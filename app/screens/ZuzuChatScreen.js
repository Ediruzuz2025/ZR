import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  LayoutAnimation,
  Platform,
  UIManager, Image
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Markdown from 'react-native-markdown-display';
import { auth, db } from '../../firebase/config';
import { collection, getDocs, getDoc, doc } from 'firebase/firestore';
import ZuzuChat from '../components/ZuzuChat';

if (Platform.OS === 'android') {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

export default function ZuzuChatScreen() {
  const [user, setUser] = useState(null);
  const [articles, setArticles] = useState([]);
  const [filteredArticles, setFilteredArticles] = useState([]);
  const [search, setSearch] = useState('');
  const [expandedIndex, setExpandedIndex] = useState(null);
  const [showChat, setShowChat] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {

        const docSnap = await getDoc(doc(db, 'users', auth.currentUser.uid));

        if (docSnap.exists()) {
            const user = docSnap.data();
         ``
            setUser({ uid: auth.currentUser.uid, ...user }); // ✅ Fix here
        }
    };

    const fetchArticles = async () => {
      const snapshot = await getDocs(collection(db, 'support_articles'));
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      }));
      setArticles(data);
      setFilteredArticles(data);
    };
    fetchUser();
    fetchArticles();
  }, []);

  const toggleExpand = (index) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedIndex(index === expandedIndex ? null : index);
  };

  const handleSearch = (text) => {
    setSearch(text);
    const q = text.toLowerCase();
    const filtered = articles.filter(a =>
      a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q)
    );
    setFilteredArticles(filtered);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.greeting}>
        Hi {user?.name || 'there'}, How can we help?
      </Text>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color="#888" style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={handleSearch}
          placeholder="Search help articles..."
        />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {filteredArticles.map((item, index) => {
          const isExpanded = expandedIndex === index;
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => toggleExpand(index)}
              activeOpacity={0.9}
              style={[styles.faqItem, isExpanded && styles.faqItemExpanded]}
            >
              <View style={styles.faqHeader}>
                <Text style={styles.faqTitle}>{item.title}</Text>
                <Ionicons
                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color="#555"
                />
              </View>
              {isExpanded && (
                <Markdown style={markdownStyles}>
                  {item.content}
                </Markdown>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Floating chat button */}
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => setShowChat(true)}
      >
        <Ionicons name="chatbox-ellipses" size={30} color="#fff" />

      </TouchableOpacity>

      {/* Chatbot Modal */}
      <Modal
        visible={showChat}
        animationType="slide"
        transparent
        onRequestClose={() => setShowChat(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Image
                source={require('../../assets/images/Icon_Only.png')}
                style={{
                  width: 36,
                  height: 36,
                  marginLeft: 16,
                  borderRadius: 8,
                }}
                resizeMode="contain"
              />
              <Text style={styles.modalTitle}>Zuzu Bot</Text>
              <TouchableOpacity onPress={() => setShowChat(false)}>
                <Ionicons name="close" size={22} color="#000" />
              </TouchableOpacity>
            </View>
            <View style={{ flex: 1 }}>
              <ZuzuChat userId={user?.uid} role="passenger" />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#fff' },
  scrollContainer: { paddingBottom: 100 },
  greeting: {
    fontSize: 20,
    fontWeight: '700',
    marginHorizontal: 12,
    marginBottom: 20,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f1f1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 20,
  },
  searchInput: {
    fontSize: 15,
    flex: 1,
  },
  faqItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  faqItemExpanded: {
    backgroundColor: '#fff',
    borderColor: '#cbd5e1',
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  faqTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    flex: 1,
  },
  floatingButton: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    padding: 10,
    elevation: 6,
    backgroundColor: "#000",
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  modalSheet: {
    height: '45%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 50,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: -2 },
    shadowRadius: 6,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
  },
});

const markdownStyles = {
  body: { fontSize: 14, color: '#334155', lineHeight: 20, marginTop: 8 },
  heading1: { fontSize: 18, fontWeight: 'bold', marginBottom: 6 },
  heading2: { fontSize: 16, fontWeight: '600', marginBottom: 4 },
  bullet_list: { marginTop: 8, marginLeft: 10 },
  list_item: { marginBottom: 6 },
};
