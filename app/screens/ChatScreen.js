import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Image,
  Alert,
  Linking,
} from 'react-native';
import * as Location from 'expo-location';
import { db, auth } from '../../firebase/config';
import {
  collection,
  doc,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
  getDoc,
  setDoc,
} from 'firebase/firestore';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { sendPushNotification } from '../../utils/notifications';


export default function ChatScreen({ route }) {
  const { rideId, otherUserId } = route.params;
  const currentUserId = auth.currentUser.uid;
  const navigation = useNavigation();

  const chatId =
    currentUserId < otherUserId
      ? `${rideId}_${currentUserId}_${otherUserId}`
      : `${rideId}_${otherUserId}_${currentUserId}`;

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [userProfiles, setUserProfiles] = useState({});

  useEffect(() => {
    const messagesRef = collection(db, 'chats', chatId, 'messages');
    const q = query(messagesRef, orderBy('timestamp', 'desc'));

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const msgs = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      // Collect senderIds not already fetched
      const unknownSenderIds = new Set();
      msgs.forEach((msg) => {
        if (!userProfiles[msg.senderId]) {
          unknownSenderIds.add(msg.senderId);
        }
      });

      // Fetch all unknown sender profiles in parallel
      const newProfiles = { ...userProfiles };
      await Promise.all(
        Array.from(unknownSenderIds).map(async (uid) => {
          try {
            const docSnap = await getDoc(doc(db, 'users', uid));
            if (docSnap.exists()) {
              newProfiles[uid] = docSnap.data().photoURL || null;
            }
          } catch (err) {
            console.warn(`Failed to fetch profile for user ${uid}`, err);
          }
        })
      );

      setUserProfiles(newProfiles);
      setMessages(msgs);
    });

    return () => unsubscribe();
  }, [chatId]);


  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={handleReportUser} style={{ marginRight: 15 }}>
          <Ionicons name="flag-outline" size={24} color="#F87171" />
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

  const handleReportUser = () => {
    Alert.alert(
      'Report User',
      'Are you sure you want to report this user for abusive behavior?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Report',
          style: 'destructive',
          onPress: async () => {
            try {
              await addDoc(collection(db, 'reports'), {
                reporterId: currentUserId,
                reportedUserId: otherUserId,
                chatId,
                timestamp: serverTimestamp(),
                reason: 'Abusive or inappropriate content (chat)',
              });
              alert('User reported. We will review this within 24 hours.');
            } catch (err) {
              console.error('Error reporting user:', err);
              alert('Failed to report user.');
            }
          },
        },
      ]
    );
  };

  const updateChatMetadata = async (content) => {
    try {
      await setDoc(
        doc(db, 'chatsMetadata', chatId),
        {
          users: [currentUserId, otherUserId],
          lastMessage: content,
          lastTimestamp: serverTimestamp(),
          rideId: rideId,
        },
        { merge: true }
      );
    } catch (err) {
      console.error('Failed to update chat metadata:', err);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim()) return;

    const content = newMessage.trim();

    const message = {
      senderId: currentUserId,
      message: content,
      timestamp: serverTimestamp(),
    };

    try {
      await addDoc(collection(db, 'chats', chatId, 'messages'), message);
      await updateChatMetadata(content);
      setNewMessage('');

      // Fetch recipient's push token
      const recipientDoc = await getDoc(doc(db, 'users', otherUserId));
      const recipientData = recipientDoc.data();
      const expoPushToken = recipientData?.expoPushToken;

      if (expoPushToken) {
        await sendPushNotification(
          expoPushToken,
          'New Message',
          content,
          {
            type: 'chat',
            chatId,
            senderId: currentUserId,
          }
        );
      }
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };


  const sendLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        alert('Location permission is required to share your location.');
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;

      const locationMessage = {
        senderId: currentUserId,
        location: { latitude, longitude },
        timestamp: serverTimestamp(),
      };

      await addDoc(collection(db, 'chats', chatId, 'messages'), locationMessage);
      await updateChatMetadata('📍 Shared location');

      const recipientDoc = await getDoc(doc(db, 'users', otherUserId));
      const recipientData = recipientDoc.data();
      const expoPushToken = recipientData?.expoPushToken;

      if (expoPushToken) {
        await sendPushNotification(
          expoPushToken,
          'Location Shared',
          '📍 Tap to view on map',
          {
            type: 'location',
            chatId,
            senderId: currentUserId,
          }
        );
      }
    } catch (err) {
      console.error('Error sharing location:', err);
      alert('Failed to share location.');
    }
  };


  const renderMessage = ({ item }) => {
    const isCurrentUser = item.senderId === currentUserId;
    const profilePic = userProfiles[item.senderId];
    const isLocation = item.location;

    return (
      <View
        style={[
          styles.messageContainer,
          isCurrentUser ? styles.sentContainer : styles.receivedContainer,
        ]}
      >
        {!isCurrentUser && profilePic && (
          <Image source={{ uri: profilePic }} style={styles.avatar} />
        )}
        <View
          style={[
            styles.message,
            isCurrentUser ? styles.sentMessage : styles.receivedMessage,
          ]}
        >
          {isLocation ? (
            <TouchableOpacity
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps?q=${item.location.latitude},${item.location.longitude}`
                )
              }
            >
              <Text style={styles.messageText}>📍 Shared location</Text>
              <Text style={{ color: '#38BDF8', marginTop: 4, fontSize: 12 }}>
                Tap to open in Google Maps
              </Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.messageText}>{item.message}</Text>
          )}
        </View>
        {isCurrentUser && profilePic && (
          <Image source={{ uri: profilePic }} style={styles.avatar} />
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <FlatList
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          inverted
        />

        <View style={styles.inputContainer}>
          <TouchableOpacity onPress={sendLocation} style={{ marginRight: 8 }}>
            <Ionicons name="location-outline" size={20} color="#38BDF8" />
          </TouchableOpacity>
          <TextInput
            style={styles.input}
            value={newMessage}
            onChangeText={setNewMessage}
            placeholder="Type a message..."
            placeholderTextColor="#94A3B8"
          />
          <TouchableOpacity onPress={sendMessage}>
            <Ionicons name="send" size={20} color="#F8FAFC" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFDF6',
  },
  container: {
    flex: 1,
    paddingHorizontal: 15,
    paddingBottom: 10,
  },
  messageContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 10,
  },
  sentContainer: {
    justifyContent: 'flex-end',
  },
  receivedContainer: {
    justifyContent: 'flex-start',
  },
  message: {
    padding: 10,
    borderRadius: 12,
    maxWidth: '70%',
  },
  sentMessage: {
    backgroundColor: '#2563EB',
    marginLeft: 8,
  },
  receivedMessage: {
    backgroundColor: '#1E293B',
    marginRight: 8,
  },
  messageText: {
    color: '#F8FAFC',
    fontSize: 15,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e1e1e',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 10,
  },
  input: {
    flex: 1,
    height: 44,
    color: '#F8FAFC',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#334155',
    marginHorizontal: 5,
  },
});
