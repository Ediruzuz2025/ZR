// AboutScreen.js
import React from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function AboutScreen() {
  return (
    <ScrollView style={styles.container}>
      {/* App logo and version */}
      <View style={styles.logoSection}>
        <Image
          source={require('../../assets/images/icon.png')}
          style={styles.logo}
        />
        <Text style={styles.appName}>ZuzuRide</Text>
        <Text style={styles.version}>Version 4.4.0</Text>
      </View>
      {/* Description */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About the App</Text>
        <Text style={styles.paragraph}>
         ZuzuRide is a community-powered ride sharing app that helps travelers connect with drivers going the same way. Post your route or hop in with someone already headed your way.
        </Text>
      </View>
      {/* Credits or Developer Info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Team members</Text>
        <Text style={styles.paragraph}>Aman Singh</Text>
        <Text style={styles.link} onPress={() => Linking.openURL('mailto:aps6mtr@gmail.com')}>
          aps6mtr@gmail.com
        </Text>
        <Text style={styles.paragraph}>Don MacGregor</Text>
        <Text style={styles.link} onPress={() => Linking.openURL('mailto:don.macgregor5@gmail.com')}>
          don.macgregor5@gmail.com
        </Text>
      </View>
      {/* Legal / Policies */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Legal</Text>
        <Text
          style={styles.link}
          onPress={() => Linking.openURL('https://www.termsfeed.com/live/13028273-5926-4ab5-8519-19157f72288f')}
        >
          Privacy Policy
        </Text>

      </View>
      {/* Footer */}
      <Text style={styles.footer}>© 2025 Skip the Drive. All rights reserved.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 20,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 30,

  },
  logo: {
    width: 92,
    height: 92,
    borderRadius: 16,
    marginBottom: 10,
  },
  appName: {
    fontSize: 42,
    fontWeight: '700',
    color: '#000',
    fontFamily: 'NotoSans-Bold'
  },
  version: {
    fontSize: 14,
    color: '#545454',
  },
  section: {
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
    fontFamily: 'NotoSans-Bold'
  },
  paragraph: {
    fontSize: 15,
    color: '#545454',
    lineHeight: 22,
    marginTop: 10,
  },
  link: {
    fontSize: 15,
    color: '#3B82F6',
    marginTop: 5,
  },
  footer: {
    textAlign: 'center',
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 40,
  },
});
