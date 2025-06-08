import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Alert, Platform } from 'react-native';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase/config';


export async function registerPushToken({ silent = false } = {}) {
  try {
    if (!Device.isDevice) {
      if (!silent) {
        Alert.alert('Physical Device Required', 'Push notifications only work on a real device.');
      }
      return null;
    }

    // Only show consent UI if not in silent mode
    if (!silent) {
      const userAgreed = await new Promise((resolve) => {
        Alert.alert(
          'Enable Notifications?',
          'We use notifications to inform you about ride requests, chat messages, and booking updates. Would you like to enable them?',
          [
            { text: 'No Thanks', onPress: () => resolve(false), style: 'cancel' },
            { text: 'Enable', onPress: () => resolve(true) },
          ],
          { cancelable: false }
        );
      });

      if (!userAgreed) return null;
    }

    // Request permission
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      if (!silent) {
        Alert.alert('Permission Denied', 'You can enable notifications later in settings.');
      }
      return null;
    }

    const tokenData = await Notifications.getExpoPushTokenAsync();
    return tokenData.data;
  } catch (err) {
    console.error('Error registering push token:', err);
    return null;
  }
}
