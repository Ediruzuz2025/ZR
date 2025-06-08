// AppSettingsScreen.js
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Image, Linking } from 'react-native';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { db, auth } from '../../firebase/config';
import { doc, getDoc } from 'firebase/firestore';

export default function AppSettingsScreen({ navigation }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const currentUser = auth.currentUser;
        if (!currentUser) {
          console.log("No user is currently signed in.");
          return;
        }

        const userRef = doc(db, 'users', currentUser.uid);
        const docSnap = await getDoc(userRef);

        if (docSnap.exists()) {
          const data = docSnap.data();

          setUser(data);
        } else {
          console.log("No user document found.");
        }
      } catch (error) {
        console.error("Error fetching user:", error);
      }
    };

    fetchUser();
  }, []);


  return (
    <ScrollView style={styles.container}>

      <View style={styles.appIcon}>
        <View style={{ flex: 1 }}>
          <Text style={styles.appTitle}>Skip The Drive</Text>
          <Text style={styles.appTagline}>Share rides, save the planet!</Text>
        </View>
        <Image source={require('../../assets/images/car_icon1.png')} style={styles.logo} />
      </View>


      {/* User Profile */}
      {user && (
        <TouchableOpacity style={styles.profileCard} onPress={() => navigation.navigate('Profile')}>
          <Image
            source={
              user.photoURL
                ? { uri: user.photoURL }
                : {uri: 'https://i.pravatar.cc/300'}
            }
            style={styles.avatar}
          />
          <View>
            <Text style={styles.name}>{user.name}</Text>
            <Text style={styles.viewProfile}>View and edit profile</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#64748B" style={{ marginLeft: 'auto' }} />
        </TouchableOpacity>
      )}

      {/* Section: App Settings */}
      <Text style={styles.sectionTitle}>App Settings</Text>

      <SettingItem
        icon={<Ionicons name="notifications-outline" size={22} color="#334155" />}
        label="Notifications"
        onPress={() => navigation.navigate('NotificationSettings')}
      />


      <SettingItem
        icon={<Ionicons name="shield-checkmark-outline" size={22} color="#334155" />}
        label="Privacy & Security"
        onPress={() => Linking.openURL('https://www.termsfeed.com/live/13028273-5926-4ab5-8519-19157f72288f')}
      />

      <SettingItem
        icon={<Ionicons name="information-circle-outline" size={22} color="#334155" />}
        label="About"
        onPress={() => navigation.navigate('About')}
      />

      <SettingItem
        icon={<FontAwesome5 name="instagram" size={20} color="#C13584" />}
        label="Follow us on Instagram"
        onPress={() => Linking.openURL('https://www.instagram.com/skip_the_drive/')}
      />
    </ScrollView>
  );
}

function SettingItem({ icon, label, onPress }) {
  return (
    <TouchableOpacity style={styles.settingItem} onPress={onPress}>
      <View style={styles.iconWrapper}>{icon}</View>
      <Text style={styles.label}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color="#94A3B8" style={{ marginLeft: 'auto' }} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFDF6',
    padding: 20,
  },
  appIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFDF6',
    padding: 20,
    marginBottom: 30,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 12,
    marginLeft: 10,
  },
  appTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
  },
  appTagline: {
    fontSize: 14,
    color: '#64748B',
  },

  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF6E9',
    borderRadius: 12,
    padding: 15,
    marginBottom: 30,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginRight: 15,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
  },
  viewProfile: {
    fontSize: 13,
    color: '#64748B',
  },
  sectionTitle: {
    fontSize: 24,
    marginBottom: 10,
    textTransform: 'uppercase',
    fontFamily: 'NotoSans-Bold'
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF6E9',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  iconWrapper: {
    width: 30,
    alignItems: 'center',
    marginRight: 10,
  },
  label: {
    fontSize: 16,
    color: '#1E293B',
  },
});
