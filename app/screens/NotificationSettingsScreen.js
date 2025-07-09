import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { registerPushToken } from '../../utils/registerPushToken';
import { db, auth } from "../../firebase/config";
import { doc, getDoc, updateDoc } from "firebase/firestore";

export default function NotificationSetupScreen({ navigation }) {
  const [loading, setLoading] = useState(true); // Initial fetch loading
  const [error, setError] = useState(false);

  const [generalNotifs, setGeneralNotifs] = useState(false);
  const [chatNotifs, setChatNotifs] = useState(false);
  const [promoNotifs, setPromoNotifs] = useState(false);
  const [saving, setSaving] = useState(false); // Saving/loading token

  useEffect(() => {
    const fetchPrefs = async () => {
      try {
        const currentUser = auth.currentUser;
        if (!currentUser) throw new Error("User not authenticated");

        const userRef = doc(db, 'users', currentUser.uid);
        const snapshot = await getDoc(userRef);
        const data = snapshot.data();

        if (data?.notificationPrefs) {
          setGeneralNotifs(data.notificationPrefs.general ?? false);
          setChatNotifs(data.notificationPrefs.chat ?? false);
          setPromoNotifs(data.notificationPrefs.promotions ?? false);
        }
      } catch (err) {
        console.error('Failed to fetch notification prefs:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    fetchPrefs();
  }, []);

  const handleSetup = async () => {
    setSaving(true);
    setError(false);

    try {
      const token = await registerPushToken();

      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error("User not authenticated");

      const userRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userRef, {
        expoPushToken: token || null,
        notificationPrefs: {
          general: generalNotifs,
          chat: chatNotifs,
          promotions: promoNotifs,
        },
      });

      navigation.replace('MainTabs');
    } catch (err) {
      console.error("Push token setup error:", err);
      setError(true);
    }

    setSaving(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Enable Notifications</Text>
      <Text style={styles.description}>
        We use notifications to alert you about ride updates, messages, and promotions. You can control these settings below.
      </Text>

      {loading ? (
        <>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.text}>Loading your preferences...</Text>
        </>
      ) : (
        <>
          <View style={styles.card}>
            <View style={styles.preference}>
              <Text style={styles.label}>General Notifications</Text>
              <Switch value={generalNotifs} onValueChange={setGeneralNotifs} />
            </View>
            <Divider />
            <View style={styles.preference}>
              <Text style={styles.label}>Chat Messages</Text>
              <Switch value={chatNotifs} onValueChange={setChatNotifs} />
            </View>
            <Divider />
            <View style={styles.preference}>
              <Text style={styles.label}>Promotions & Offers</Text>
              <Switch value={promoNotifs} onValueChange={setPromoNotifs} />
            </View>
          </View>

          {error && (
            <Text style={[styles.text, { color: '#dc2626' }]}>
              Something went wrong. Please try again.
            </Text>
          )}

          <TouchableOpacity
            style={styles.retryBtn}
            onPress={handleSetup}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.retryText}>Enable Notifications</Text>
            )}
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF',
    padding: 20,

  },
  header: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 10,
    textAlign: 'center',
  },
  description: {
    fontSize: 16,
    color: '#545454',
    textAlign: 'center',
    marginBottom: 30,
  },
  card: {
    borderWidth: 1,
    borderColor: '#e5e5e5',
    borderRadius: 12,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  preference: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
  },
  label: {
    fontSize: 16,
    color: '#1E293B',
  },
  text: {
    marginTop: 20,
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 30,
    backgroundColor: '#000',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  retryText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    backgroundColor: '#e5e5e5',
    marginHorizontal: 34,
  },
});
