// AppSettingsScreen.js
import React from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Image, Linking, Dimensions, ImageBackground } from 'react-native';
import { Ionicons, MaterialIcons, FontAwesome5 } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { db, auth } from '../../firebase/config';
import { doc, getDoc } from 'firebase/firestore';
import {
  Button, Text,
} from '@gluestack-ui/themed';
const { height } = Dimensions.get('window');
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
    <ScrollView contentContainerStyle={{backgroundColor:'#fff'}}>

      {/* User Profile */}
      {user && (
        <View style={styles.container}>
          <ImageBackground
            source={require('../../assets/extra-images/image2.png')}
            style={styles.backgroundImage}
            resizeMode="cover"
          >
            <View style={styles.overlay}>
              {/* Avatar */}
              {user.photoURL ? (
                <Image source={{ uri: user.photoURL }} style={styles.avatar} />
              ) : (
                <View style={styles.initialAvatar}>
                  <Text style={styles.initialText}>
                    {user.name?.charAt(0).toUpperCase() || 'U'}
                  </Text>
                </View>
              )}

              {/* User Info */}
              <Text style={styles.name}>{user.name}</Text>

              {/* User Rating */}
              <View style={styles.ratingSection}>
                <Ionicons name="star" size={18} color="#FBBF24" />
                <Text style={styles.ratingText}>

                  {user.rating ? `${user.rating}/5.0` : 'N/A'}
                </Text>
              </View>

              {/* Update Profile Button */}
              <TouchableOpacity style={styles.editProfile} onPress={() => navigation.navigate('Profile')}>
                <Ionicons size={20} name="create-outline" color="#000" />
                <Text style={styles.label}>Update Profile</Text>
              </TouchableOpacity>
            </View>
          </ImageBackground>
        </View>

      )}
      {/* Section: App Settings */}
      <View style={styles.settingsContainer}>
        <Text style={styles.sectionTitle}>Account</Text>

        <View style={styles.card}>
          <SettingItem
            icon={<Ionicons name="settings-outline" size={22} color="#0f172a" />}
            label="Settings"

          />
          <Divider />
          <SettingItem
            icon={<Ionicons name="globe-outline" size={22} color="#0f172a" />}
            label="Notifications"
            onPress={() => navigation.navigate('NotificationSettings')}
          />
          <Divider />
          <SettingItem
            icon={<Ionicons name="shield-checkmark-outline" size={22} color="#0f172a" />}
            label="Privacy Policy"
            onPress={() => Linking.openURL('https://www.termsfeed.com/live/13028273-5926-4ab5-8519-19157f72288f')}
          />
        </View>
      </View>
      <View style={styles.settingsContainer}>
        <Text style={styles.sectionTitle}>Extras</Text>

        <View style={styles.card}>
          <SettingItem
            icon={<Ionicons name="information-circle-outline" size={22} color="#0f172a" />}
            label="About Us"
            onPress={() => navigation.navigate('About')}
          />
          <Divider />
          <SettingItem
            icon={<FontAwesome5 name="instagram" size={20} color="#C13584" />}
            label="Follow us on Instagram"
            onPress={() => Linking.openURL('https://www.instagram.com/zuzu_ride/')}
          />
          <Divider />
          <SettingItem
            icon={<FontAwesome5 name="linkedin" size={20} />}
            label="Follow us on LinkedIn"
            onPress={() => Linking.openURL('https://www.linkedin.com/company/zu-zu-ride/')}
          />
        </View>
      </View>

    </ScrollView>
  );
}

function SettingItem({ icon, label, onPress }) {
  return (
    <TouchableOpacity style={styles.settingItem} onPress={onPress}>
      <View style={styles.iconWrapper}>{icon}</View>
      <Text style={styles.label}>{label}</Text>
      <Ionicons name="chevron-forward" size={20} color="#64748B" style={{ marginLeft: 'auto' }} />
    </TouchableOpacity>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}


const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    marginBottom: 16,
  },
  backgroundImage: {
     width: '100%',
     justifyContent: 'center',
     alignItems: 'center',
     paddingVertical: 10,
  },
  overlay: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  initialAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#276ef1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  initialText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  ratingSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },

  ratingText: {
    color: '#545454',
    fontSize: 16,
    fontWeight: 'bold',
  },
  name: {
    fontSize: 30,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 10,
  },
  label: {
    marginLeft: 6,
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 24,
    marginBottom: 10,
    textTransform: 'uppercase',
    fontFamily: 'NotoSans-Bold'
  },
  editProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#545454',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  settingsContainer: {
    padding: 16,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 12,
  },

  card: {
    borderWidth: 1,
    borderColor: '#545454',
    borderRadius: 12,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },

  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
  },

  iconWrapper: {
    marginRight: 16,
  },

  label: {
    fontSize: 16,
    color: '#545454',
  },

  divider: {
    height: 1,
    backgroundColor: '#545454',
    marginLeft: 54, // aligns divider after icon
  },
});
