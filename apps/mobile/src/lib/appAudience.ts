import Constants from 'expo-constants';

export const appRole = Constants.expoConfig?.extra?.taskroAudience === 'worker' ? 'hero' : 'customer';
export const appEntry = appRole === 'hero' ? '/taskhero' : '/get-help';
export const appDemo = appRole === 'hero' ? '/demo/taskhero' : '/demo/get-help';
export const appHome = appRole === 'hero' ? '/hero' : '/(customer)/home';
