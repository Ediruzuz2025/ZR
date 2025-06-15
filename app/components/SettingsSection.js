import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const SettingsSection = ({ title, items, show }) => {
  const filteredItems = items?.filter(item => item.show === undefined || item.show);

  return (
    <View style={styles.container}>
      {title && (
        <>
          <Text style={styles.sectionTitle}>{title}</Text>
          <View style={styles.smallDivider} />
        </>
      )}
      <View style={styles.card}>
        {filteredItems.map((item, index) => (
          <View key={index}>
            <View style={styles.settingItem}>
              {item.icon && <Ionicons name={item.icon} size={18} color="#276EF1" style={styles.icon} />}
              {item.label && (
                <Text style={[styles.label, item.value ? { fontWeight: 'bold' } : {}]}>
                  {item.label}
                </Text>
              )}
              {item.value && (
                <Text style={styles.value}>
                  {item.value}
                </Text>
              )}
            </View>
            {index < filteredItems.length - 1 && <View style={styles.divider} />}
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    width: '100%',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#545454',
    marginBottom: 8,
  },
  smallDivider: {
    height: 2,
    width: 40,
    backgroundColor: '#276EF1',
    marginBottom: 12,
    borderRadius: 1,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    justifyContent: 'space-between',
  },
  icon: {
    marginRight: 10,
  },
  label: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  value: {
    fontSize: 16,
    color: '#545454',
    fontWeight: 400,
  },
  divider: {
    height: 1,
    backgroundColor: '#eee',
    marginHorizontal: 12,
  },
});

export default SettingsSection;
