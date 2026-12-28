/// <reference types="google.maps" />
"use client";
import { useEffect, useRef, useState } from "react";

type Stop = { id: string; sequence_no: number; latitude: number; longitude: number };
let loading: Promise<void> | undefined;

function loadMaps() {
  if (window.google?.maps?.Map) return Promise.resolve();
  if (loading) return loading;
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) return Promise.reject(new Error("Map configuration unavailable"));
  loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://maps.googleapis.com/maps/api/js?" + new URLSearchParams({ key, v: "quarterly" });
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(new Error("Map service unavailable"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export function SavedStopsMap({ stops }: { stops: Stop[] }) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const markers: google.maps.Marker[] = [];
    setFailed(false);
    void loadMaps().then(() => {
      if (!active || !container.current || !stops.length) return;
      const map = new google.maps.Map(container.current, { zoom: 16, mapTypeControl: false, streetViewControl: false });
      const bounds = new google.maps.LatLngBounds();
      for (const stop of stops) {
        const position = { lat: Number(stop.latitude), lng: Number(stop.longitude) };
        markers.push(new google.maps.Marker({ map, position, label: String(stop.sequence_no + 1) }));
        bounds.extend(position);
      }
      if (bounds.getNorthEast().equals(bounds.getSouthWest())) map.setCenter(bounds.getCenter());
      else map.fitBounds(bounds, 36);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; markers.forEach(marker => marker.setMap(null)); };
  }, [stops]);
  return failed ? <p role="status">Map unavailable. Open a saved stop below for directions.</p> :
    <div ref={container} aria-label="Map of saved task stops" style={{ height: 280, borderRadius: 16, overflow: "hidden" }} />;
}
