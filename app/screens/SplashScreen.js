import React, { useEffect } from 'react';
import { View, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { auth, db } from '../../firebase/config';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { registerPushToken } from '../../utils/registerPushToken';
import { checkAppVersion } from '../../utils/checkAppVersion';
import { reload } from 'firebase/auth'; // Needed for syncing emailVerified

export default function SplashScreen({ navigation }) {
  useEffect(() => {
    checkAppVersion();

    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        await syncEmailVerified(user);

        const uid = user.uid;
        const userRef = doc(db, 'users', uid);
        const docSnap = await getDoc(userRef);

        if (docSnap.exists()) {
          const userData = docSnap.data();

          if (userData.expoPushToken) {
            const newToken = await registerPushToken({ silent: true });

            if (newToken && newToken !== userData.expoPushToken) {
              await updateDoc(userRef, { expoPushToken: newToken });
            }

            navigation.replace('MainTabs');
          } else {
            navigation.replace('NotificationSetup');
          }
        } else {
          navigation.replace('ProfileSetup');
        }
      } else {
        navigation.replace('Auth');
      }
    });

    return unsubscribe;
  }, []);

  return (
    <View style={styles.container}>
      <Image
        source={require('../../assets/images/Icon_Only.png')}
        style={styles.logoImage}
        resizeMode="contain"
      />
      <ActivityIndicator size="large" />
    </View>
  );
}


const syncEmailVerified = async (user) => {
  try {
    await reload(user);
    const isVerified = user.emailVerified;

    const userRef = doc(db, 'users', user.uid);
    await updateDoc(userRef, {
      emailVerified: isVerified,
    });
  } catch (error) {
    console.error(' Error syncing emailVerified:', error.message);
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: 120,
    height: 120,
    marginBottom: 20,
  },
});
