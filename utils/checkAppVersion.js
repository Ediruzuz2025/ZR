import { Alert, Platform, Linking } from 'react-native';
import { db } from '../firebase/config';
import { getDocs, collection } from 'firebase/firestore';
import Constants from 'expo-constants';

 // <-- Replace with your real Play Store package

export const checkAppVersion = async () => {
  const currentVersion = Constants.expoConfig?.version;
  console.log(currentVersion);

  const appStoreLink =
    Platform.OS === 'ios'
      ? 'https://apps.apple.com/ca/app/skipthedrive/id6738952030' // <-- Replace with your real App Store URL
      : 'https://play.google.com/store/apps/details?id=com.yourapp.package';
  try {
    const snapshot = await getDocs(collection(db, 'appConfig'));
    const platform = Platform.OS;
    const config = snapshot.docs.find(doc => doc.data().platform === platform)?.data();

    if (!config) return;

    if (config.forceUpdate && config.latestVersion !== currentVersion) {
      Alert.alert(
        'Update Required',
        'A new version of the app is available. Please update to continue.',
        [
          {
            text: 'Update Now',
            onPress: () => Linking.openURL(appStoreLink),
          },
        ],
        { cancelable: false }
      );
    }
  } catch (error) {
    console.error('Version check failed:', error);
    // Optionally show a non-blocking alert or log error
  }
};
