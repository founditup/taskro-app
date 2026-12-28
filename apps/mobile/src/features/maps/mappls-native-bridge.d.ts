import type { ComponentType, ReactNode } from "react";
import type { Feature } from "geojson";
import type { StyleProp, ViewStyle } from "react-native";

type MapViewProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  compassEnabled?: boolean;
  rotateEnabled?: boolean;
  pitchEnabled?: boolean;
  scrollEnabled?: boolean;
  zoomEnabled?: boolean;
  logoEnabled?: boolean;
  attributionEnabled?: boolean;
  enableTraffic?: boolean;
  onDidFinishLoadingMap?: () => void;
  onMapError?: (error: { code: number; message?: string }) => void;
  onPress?: (feature: Feature) => void;
};

type CameraProps = {
  centerCoordinate: number[];
  zoomLevel?: number;
  animationMode?: "flyTo" | "moveTo" | "linearTo" | "easeTo";
  animationDuration?: number;
};

type PointAnnotationProps = {
  id: string;
  title?: string;
  coordinate: number[];
  children: ReactNode;
};

type ShapeSourceProps = { id: string; shape: Feature; children?: ReactNode };
type LineLayerProps = { id: string; style?: Record<string, unknown> };

export const MapView: ComponentType<MapViewProps>;
export const Camera: ComponentType<CameraProps>;
export const PointAnnotation: ComponentType<PointAnnotationProps>;
export const ShapeSource: ComponentType<ShapeSourceProps>;
export const LineLayer: ComponentType<LineLayerProps>;
