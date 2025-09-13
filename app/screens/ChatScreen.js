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
import { sendRideUpdateEmail } from '../../utils/sendRideUpdateEmail.js';

export default function ChatScreen({ route, navigation }) {
  const { rideId, otherUserId } = route.params;
  const currentUserId = auth.currentUser.uid;
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [userProfiles, setUserProfiles] = useState({});
  const otherUserProfile = userProfiles[otherUserId] || {};
  const otherUserName = otherUserProfile.name || 'Unknown';
  const otherUserPhotoURL = otherUserProfile.photoURL || null;
  const isVerified = otherUserProfile.isVerified;
  const chatId = currentUserId < otherUserId ? `${rideId}_${currentUserId}_${otherUserId}` : `${rideId}_${otherUserId}_${currentUserId}`;
  const [rideData, setRideData] = useState(null);

  useEffect(() => {
    const fetchRideData = async () => {
      try {
        const rideDoc = await getDoc(doc(db, 'rides', rideId));
        if (rideDoc.exists()) {
          setRideData(rideDoc.data());
        }
      } catch (err) {
        console.warn('Failed to load ride info:', err);
      }
    };
    fetchRideData();
  }, [rideId]);

  useEffect(() => {
    const fetchUserProfiles = async () => {
      const userIds = [currentUserId, otherUserId];
      const newProfiles = {};

      await Promise.all(userIds.map(async (uid) => {
        try {
          const userRef = doc(db, 'users', uid);
          const docSnap = await getDoc(userRef);
          if (docSnap.exists()) {
            const userData = docSnap.data();
            newProfiles[uid] = {
              photoURL: userData.photoURL || null,
              name: userData.name || '',
              isVerified: userData.isVerified || false,
            };
          }
        } catch (err) {
          console.warn(`Failed to fetch user profile for ${uid}`, err);
        }
      }));

      setUserProfiles((prev) => ({
        ...prev,
        ...newProfiles,
      }));
    };

    fetchUserProfiles();
  }, [currentUserId, otherUserId]);


  useEffect(() => {
    const messagesRef = collection(db, 'chats', chatId, 'messages');
    const q = query(messagesRef, orderBy('timestamp', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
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
      const profileData = userProfiles[currentUserId]
      await sendRideUpdateEmail(
          recipientData?.email,
          'd-80000054a72b4c7a9278c2251a1ab542',
          {
            userName: otherUserName,
            otherUserName: profileData.name,
            message: content,
            year: '2025',
          }
      );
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
    const profileData = userProfiles[item.senderId] || {};
    const profilePic = profileData.photoURL;
    const senderName = profileData.name;
    const isLocation = item.location;

    return (
      <View
        style={[
          styles.messageContainer,
          isCurrentUser ? styles.sentContainer : styles.receivedContainer,
        ]}
      >
      <TouchableOpacity
        onPress={() => navigation.navigate('ProfileView', { userId: item.senderId })}
      >
       {!isCurrentUser && (
         profilePic ? (
           <Image source={{ uri: profilePic }} style={styles.avatar} />
         ) : (
           <View style={styles.avatar}>
             <Text style={styles.initials}>{getInitials(senderName || 'U')}</Text>
           </View>
         )
       )}
      </TouchableOpacity>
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
        <TouchableOpacity
          onPress={() => navigation.navigate('ProfileView', { userId: item.senderId })}
        >
       {isCurrentUser && (
         profilePic ? (
           <Image source={{ uri: profilePic }} style={styles.avatar} />
         ) : (
           <View style={styles.avatar}>
             <Text style={styles.initials}>{getInitials(senderName || 'U')}</Text>
           </View>
         )
       )}
        </TouchableOpacity>
      </View>
    );
  };

  return (

  <KeyboardAvoidingView
    style={styles.container}
    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    keyboardVerticalOffset={90}
  >
    <View style={styles.headerWrapper}>
      {/* User Info */}
      <View style={styles.userInfoRow}>
        <TouchableOpacity
          onPress={() =>
            navigation.navigate('ProfileView', { userId: otherUserId })
          }
        >
          {otherUserPhotoURL ? (
            <Image source={{ uri: otherUserPhotoURL }} style={styles.headerAvatar} />
          ) : (
            <View style={styles.headerAvatar}>
              <Text style={styles.headerInitials}>{getInitials(otherUserName)}</Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={styles.nameRow}>
          <Text style={styles.userName}>{otherUserName}</Text>
            {!isVerified && (
              <View style={styles.verifiedBadge}>
                <Ionicons
                  name="checkmark-circle"
                  size={16}
                  color="#276EF1"
                  style={styles.verificationIcon}
                />
                <Text style={styles.verifiedText}>Verified profile</Text>
              </View>
            )}
        </View>
      </View>

      {/* Ride Info */}
      <TouchableOpacity
        onPress={() => navigation.navigate('RideInfo', { rideId: rideId })}
      >
        <View style={styles.rideInfoBox}>
          <Text style={styles.routeText}>{rideData?.from} → {rideData?.to}</Text>
          <Text style={styles.dateText}>
            {rideData?.date ? formatDateUTC(rideData.date) : 'Date not available'}
          </Text>
          {rideData?.vehicleInfo && (
            <Text style={styles.vehicleText}>
              {rideData.vehicleInfo.make} {rideData.vehicleInfo.model} ({rideData.vehicleInfo.plateNumber})
            </Text>
          )}
        </View>
      </TouchableOpacity>

    </View>
      <SafeAreaView style={styles.safeArea}>
        <FlatList
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          inverted
        />


        <View style={styles.inputRow}>
          <TouchableOpacity onPress={sendLocation} style={{ marginRight: 8 }}>
            <Ionicons name="location-outline" size={20} color="#276ef1" />
          </TouchableOpacity>
          <TextInput
            style={styles.input}
            value={newMessage}
            onChangeText={setNewMessage}
            placeholder="Type a message..."
            placeholderTextColor="#94A3B8"
          />
          <TouchableOpacity style={styles.sendButton} onPress={sendMessage}>
            <Text style={{ color: '#fff', fontWeight: '600' }}>Send</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>

  );
}

function getInitials(name) {
  const names = name.trim().split(' ');
  if (names.length === 0) return 'U';
  if (names.length === 1) return names[0][0].toUpperCase();
  return (names[0][0] + names[1][0]).toUpperCase();
}

  const formatDateUTC = (date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(date));
  };


const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 10,
  },
  container: {
    flex: 1,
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
    backgroundColor: '#276ef1',
    marginLeft: 8,
  },
  receivedMessage: {
    backgroundColor: '#545454',
    marginRight: 8,
  },
  messageText: {
    color: '#fff',
    fontSize: 15,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#e5e5e5',
    marginBottom:20
  },
  input: {
    flex: 1,
    backgroundColor: '#e5e5e5',
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
  },
  sendButton: {
    marginLeft: 12,
    backgroundColor: '#000',
    borderRadius: 25,
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#276ef1',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
  },
  initials: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  headerWrapper: {
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
    backgroundColor: '#fff',
    padding: 10,
  },

  userInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },

  headerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#276ef1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  headerInitials: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 12,
  },

  verificationIcon: {
    marginRight: 4,
  },

  verifiedText: {
    fontSize: 11,
    color: '#276EF1',
    fontWeight: '500',
  },
  userName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#111',
  },

  rideInfoBox: {
    backgroundColor: '#e5e5e5',
    borderRadius: 10,
    padding: 10,
  },

  routeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },

  dateText: {
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
  },

  vehicleText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },


});
