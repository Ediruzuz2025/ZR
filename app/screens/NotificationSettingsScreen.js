import React, { useState } from 'react';
import { View, Text, StyleSheet, Switch, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function NotificationSettingsScreen() {
  const [generalNotifs, setGeneralNotifs] = useState(true);
  const [chatNotifs, setChatNotifs] = useState(true);
  const [promoNotifs, setPromoNotifs] = useState(false);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}> Settings</Text>

      <NotificationToggle
        icon="notifications"
        label="General Notifications"
        value={generalNotifs}
        onValueChange={setGeneralNotifs}
      />

      <NotificationToggle
        icon="chatbubbles-outline"
        label="Chat Messages"
        value={chatNotifs}
        onValueChange={setChatNotifs}
      />

      <NotificationToggle
        icon="pricetags-outline"
        label="Promotions & Offers"
        value={promoNotifs}
        onValueChange={setPromoNotifs}
      />

    </ScrollView>
  );
}

function NotificationToggle({ icon, label, value, onValueChange }) {
  return (
    <View style={styles.toggleItem}>
      <View style={styles.iconWrapper}>
        <Ionicons name={icon} size={22} color="#334155" />
      </View>
      <Text style={styles.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: "#CBD5E1", true: "#2563EB" }}
        thumbColor={value ? "#1D4ED8" : "#f4f3f4"}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFDF6',
    padding: 20,
  },
  header: {
    fontSize: 32,
    fontWeight: '700',
    color: '#1E293B',
    marginVertical: 30,
    fontFamily: 'NotoSans-Bold'
  },
  toggleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF6E9',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  iconWrapper: {
    width: 30,
    alignItems: 'center',
    marginRight: 10,
  },
  label: {
    flex: 1,
    fontSize: 16,
    color: '#1E293B',
  },
});
