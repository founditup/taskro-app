import { PermissionsAndroid, Platform } from 'react-native';
import { AudioModule } from 'expo-audio';
import { requestCameraPermissionsAsync } from 'expo-image-picker';

export async function requestCallingPermissions(video: boolean) {
  if (Platform.OS === 'android') {
    const permissions = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, ...(video ? [PermissionsAndroid.PERMISSIONS.CAMERA] : [])];
    const grants = await PermissionsAndroid.requestMultiple(permissions);
    if (permissions.some(permission => grants[permission] !== PermissionsAndroid.RESULTS.GRANTED)) throw new Error('Allow microphone access, and camera access for video, in Android app settings.');
  } else if (Platform.OS === 'ios') {
    if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) throw new Error('Allow microphone access in iOS Settings → Taskro.');
    if (video && !(await requestCameraPermissionsAsync()).granted) throw new Error('Allow camera access in iOS Settings → Taskro for video calls.');
  }
}
