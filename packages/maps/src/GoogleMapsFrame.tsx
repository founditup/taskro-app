'use client';

import { useState, type CSSProperties } from 'react';
import { googleMapsEmbedUrl as buildEmbedUrl, googleMapsOpenUrl, parseGoogleMapsInput, type GoogleMapsLocation } from './googleLinks';

export interface GoogleMapsPoint extends GoogleMapsLocation {
  id?: string | undefined;
  label?: string | undefined;
}
export interface GoogleMapsFrameProps {
  points: readonly GoogleMapsPoint[];
  googleMapsUrl?: string | undefined;
  googleMapsEmbedUrl?: string | undefined;
  height?: CSSProperties['height'] | undefined;
  className?: string | undefined;
}

export function GoogleMapsFrame({ points, height = 260, className, googleMapsUrl, googleMapsEmbedUrl }: GoogleMapsFrameProps) {
  const [selectedStop, setSelectedStop] = useState(0);
  const stops = points.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180);
  const selected = Math.min(selectedStop, Math.max(0, stops.length - 1));
  const point = stops[selected];
  const link = parseGoogleMapsInput(googleMapsUrl ?? "");
  const embed = parseGoogleMapsInput(googleMapsEmbedUrl ?? "")?.embedUrl ?? link?.embedUrl;
  return <div className={className}>
    {stops.length > 1 && <div role="group" aria-label="Preview stop" style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
      {stops.map((stop, index) => <button key={stop.id ?? index} type="button"
        style={{border:"1px solid #dfe6df",borderRadius:12,padding:"9px 13px",background:index===selected?"#306D38":"#f3f6f0",color:index===selected?"white":"#26352b",cursor:"pointer",font:"inherit",fontSize:13}} aria-pressed={index === selected} onClick={() => setSelectedStop(index)}>
        {stop.label ?? `Stop ${index + 1}`}
      </button>)}
    </div>}
    {point ? <>
      <iframe title="Google Maps preview" src={buildEmbedUrl(point)} loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin" allowFullScreen
        style={{ width: '100%', height, border: 0, borderRadius: 12 }} />
      <a style={{display:"inline-block",color:"#306D38",fontWeight:700,fontSize:13,padding:"9px 0"}} href={googleMapsOpenUrl(point)} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
    </> : <>{embed && <iframe title="Google Maps preview" src={embed} style={{width:"100%",height,border:0,borderRadius:12}} allowFullScreen/>}{link && <a style={{display:"inline-block",color:"#306D38",fontWeight:700,fontSize:13,padding:"9px 0"}} href={link.url} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>}{!embed && <p>{link ? "Open this shared location in Google Maps. Confirm coordinates to add a preview." : "No location to preview."}</p>}</>}
    <p style={{color:"#737b72",fontSize:11,lineHeight:1.5,margin:"4px 0"}}>Read-only preview. Pins in this map do not update your saved Taskro location.</p>
  </div>;
}
