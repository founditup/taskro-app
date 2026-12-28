import { parseGoogleMapsInput } from "@taskro/maps/google-links";
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radius } from "../customer/theme";
import { MapplsMap } from "./MapplsMap";
import { searchGoogleAddresses, resolveGoogleAddress, reverseGoogleAddress } from "./googleAddress";
import type { MapPoint, PlaceSuggestion } from "./types";
type GooglePoint = MapPoint & { googleMapsUrl?: string; googleMapsEmbedUrl?: string };
type ParsedLink = NonNullable<ReturnType<typeof parseGoogleMapsInput>>;
const validCoordinates = (latitude: number, longitude: number) => Number.isFinite(latitude) && Math.abs(latitude) <= 90 && Number.isFinite(longitude) && Math.abs(longitude) <= 180;

/** Coordinates are selected only after an explicit user confirmation. */
export function selectGooglePoint(link: ParsedLink | null, latitude: number, longitude: number, label: string): GooglePoint | undefined {
  if (!validCoordinates(latitude, longitude)) return undefined;
  // Revalidate even when called with a previously parsed or persisted link.
  const safeLink = link ? parseGoogleMapsInput(link.url) : null;
  if (link && !safeLink) return undefined;
  const embed = link?.embedUrl ? parseGoogleMapsInput(link.embedUrl) : null;
  return {
    id: `google-${latitude}-${longitude}`,
    latitude, longitude,
    label: label.trim() || "Selected place",
    ...(safeLink ? { googleMapsUrl: safeLink.url } : {}),
    ...(embed?.embedUrl ? { googleMapsEmbedUrl: embed.embedUrl } : {}),
  };
}

export function LocationField({ label, placeholder, value, onChange }: { label: string; placeholder: string; value?: MapPoint | undefined; onChange: (point: MapPoint | undefined) => void }) {
  const [address, setAddress] = useState(value?.label ?? "");
  const [pin, setPin] = useState<MapPoint>();
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const generation = useRef(0);
  const selection = useRef(0);

  useEffect(() => {
    if (value) {
      setAddress(value.label); setPin(undefined); setQuery(""); setSuggestions([]);
    }
  }, [value]);
  useEffect(() => {
    const request = ++generation.current;
    if (query.trim().length < 3) { setSuggestions([]); setSearching(false); return; }
    setSearching(true);
    const timer = setTimeout(() => {
      const text = /coimbatore|kovai/i.test(query) ? query : query + ", Coimbatore";
      void searchGoogleAddresses(text).then(results => {
        if (request !== generation.current) return;
        setSuggestions(results);
        setMessage(results.length ? "" : "No matching places. Try a nearby landmark or select the place on the map.");
      }).catch(() => { if (request === generation.current) setMessage("Place search is unavailable. Select your location on the map."); })
        .finally(() => { if (request === generation.current) setSearching(false); });
    }, 600);
    return () => { clearTimeout(timer); if (generation.current === request) generation.current++; };
  }, [query]);
  useEffect(() => () => { generation.current++; selection.current++; }, []);

  const choose = async (place: PlaceSuggestion) => {
    const request = ++selection.current;
    generation.current++; setQuery(""); setSuggestions([]); setSearching(true); setMessage("");
    try {
      const resolved = await resolveGoogleAddress(place);
      if (request !== selection.current) return;
      const point = selectGooglePoint(null, resolved.latitude!, resolved.longitude!, resolved.address);
      if (!point) throw Error("This place has no valid map location.");
      setAddress(point.label); setPin(point); onChange(undefined);
    } catch (cause) { if (request === selection.current) setMessage(cause instanceof Error ? cause.message : "Unable to locate this place."); }
    finally { if (request === selection.current) setSearching(false); }
  };
  const pick = (latitude: number, longitude: number) => {
    const point = selectGooglePoint(null, latitude, longitude, address);
    if (!point) return;
    selection.current++; generation.current++; setQuery(""); setSuggestions([]); setSearching(false);
    setPin(point); onChange(undefined); setMessage("");
  };
  const confirm = () => {
    if (!pin || !address.trim()) { setMessage("Add the place name or a nearby landmark before confirming."); return; }
    onChange({ ...pin, label: address.trim() }); setMessage("");
  };
  const locate = async () => {
    const request = ++selection.current; generation.current++;
    setLocating(true); setMessage(""); setQuery(""); setSuggestions([]);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (request !== selection.current) return;
      if (permission.status !== "granted") throw Error("Location permission is required. Search for your place instead.");
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      if (request !== selection.current) return;
      const latitude = position.coords.latitude, longitude = position.coords.longitude;
      let name = "";
      try {
        name = await reverseGoogleAddress(latitude, longitude) || "";
      } catch { /* A place name can be supplied when address lookup is unavailable. */ }
      if (request !== selection.current) return;
      if (name) setAddress(name);
      setPin(selectGooglePoint(null, latitude, longitude, name || address));
      onChange(undefined);
      if (!name && !address.trim()) setMessage("Your position is shown. Add the place name or a nearby landmark.");
    } catch (error) {
      if (request === selection.current) setMessage(error instanceof Error ? error.message : "Could not find your location. Search for a place instead.");
    } finally { setLocating(false); }
  };
  return <View style={styles.wrap}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={`${label} search address`} value={address}
      onChangeText={text => { selection.current++; generation.current++; setPin(undefined); setAddress(text); setQuery(text); setSuggestions([]); setMessage(""); onChange(undefined); }}
      placeholder={placeholder || "Search area, street or landmark"} style={styles.input}/>
    {searching && <ActivityIndicator color={colors.green}/>}
    {suggestions.map(place => <Pressable key={place.id} accessibilityRole="button" accessibilityLabel={`Select ${place.address}`} onPress={()=>choose(place)} style={styles.result}>
      <Text style={styles.label}>{place.label}</Text><Text style={styles.message}>{place.address}</Text>
    </Pressable>)}
    {suggestions.length > 0 && <Text style={styles.message}>Address suggestions powered by Google</Text>}
    <Pressable accessibilityRole="button" disabled={locating} onPress={()=>void locate()}><Text style={styles.link}>{locating ? "Finding your location…" : "Use current location"}</Text></Pressable>
    <Text style={styles.message}>Select a place, then adjust its pin on Google Maps if needed.</Text>
    <MapplsMap points={pin ? [pin] : value ? [value] : []} height={240} interactive onPick={pick}/>
    {pin && <Pressable accessibilityRole="button" onPress={confirm} style={styles.button}><Text style={styles.buttonText}>Confirm location</Text></Pressable>}
    {value && <Text style={styles.label}>✓ {value.label}</Text>}
    {!!message && <Text accessibilityRole="alert" style={styles.message}>{message}</Text>}
  </View>;
}
const styles = StyleSheet.create({
  wrap: { gap: 8 }, label: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  input: { minHeight: 50, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink, fontSize: 15 },
  result: { padding: 14, gap: 4, borderBottomWidth: 1, borderColor: colors.line },
  message: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  link: { color: colors.green, fontWeight: "700", paddingVertical: 8 },
  button: { backgroundColor: colors.green, borderRadius: radius.md, padding: 14, alignItems: "center" },
  buttonText: { color: "white", fontWeight: "700" },
});
