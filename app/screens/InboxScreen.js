import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Alert,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { SwipeListView } from 'react-native-swipe-list-view';
import { auth, db } from '../../firebase/config';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  getDoc,
  doc,
  deleteDoc,
  updateDoc,
  arrayUnion,
  getDocs,
} from 'firebase/firestore';
import { useNavigation } from '@react-navigation/native';
import { formatDistanceToNow } from 'date-fns';

export default function InboxScreen() {
  const currentUserId = auth.currentUser.uid;
  const [chats, setChats] = useState([]);
  const [showArchived, setShowArchived] = useState(false);
  const navigation = useNavigation();

  useEffect(() => {
    const q = query(
      collection(db, 'chatsMetadata'),
      where('users', 'array-contains', currentUserId),
      orderBy('lastTimestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const chatList = [];

      for (let docSnap of snapshot.docs) {
        const data = docSnap.data();
        const isArchived = data.archivedBy?.includes(currentUserId);

        if (showArchived && !isArchived) continue;
        if (!showArchived && isArchived) continue;

        const chatId = docSnap.id;
        const otherUserId = data.users.find((uid) => uid !== currentUserId) || currentUserId;
        const userDoc = await getDoc(doc(db, 'users', otherUserId));
        const otherUser = userDoc.exists() ? userDoc.data() : {};

        chatList.push({
          key: chatId,
          chatId,
          rideId: data.rideId,
          lastMessage: data.lastMessage,
          lastTimestamp: data.lastTimestamp?.toDate(),
          otherUserId,
          otherUserName: otherUser.name || 'Unknown',
          otherUserPhoto: otherUser.photoURL || null,
        });
      }

      setChats(chatList);
    });

    return () => unsubscribe();
  }, [showArchived]);

  const archiveChat = async (chatId) => {
    try {
      await updateDoc(doc(db, 'chatsMetadata', chatId), {
        archivedBy: arrayUnion(currentUserId),
      });
    } catch (err) {
      console.error('Archive error:', err);
      alert('Failed to archive chat.');
    }
  };

  const deleteChat = async (chatId) => {
    try {
      const messagesRef = collection(db, 'chats', chatId, 'messages');
      const snap = await getDocs(messagesRef);
      const deletes = snap.docs.map((d) => deleteDoc(d.ref));
      await Promise.all(deletes);
      await deleteDoc(doc(db, 'chatsMetadata', chatId));
    } catch (err) {
      console.error('Delete error:', err);
      alert('Failed to delete chat.');
    }
  };

  const confirmDelete = (chatId) => {
    Alert.alert('Delete Chat', 'Are you sure you want to permanently delete this chat?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteChat(chatId) },
    ]);
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.chatItem}
      onPress={() =>
        navigation.navigate('Chat', {
          rideId: item.rideId,
          otherUserId: item.otherUserId,
        })
      }
    >
      {item.otherUserPhoto ? (
        <Image source={{ uri: item.otherUserPhoto }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarFallback]}>
          <Text style={styles.avatarText}>
            {item.otherUserName?.[0]?.toUpperCase() || '?'}
          </Text>
        </View>
      )}
      <View style={styles.chatDetails}>
        <Text style={styles.username}>{item.otherUserName}</Text>
        <Text style={styles.message} numberOfLines={1}>
          {item.lastMessage}
        </Text>
      </View>
      <Text style={styles.time}>
        {item.lastTimestamp
          ? formatDistanceToNow(item.lastTimestamp, { addSuffix: true })
          : ''}
      </Text>
    </TouchableOpacity>
  );

  const renderHiddenItem = ({ item }) => (
    <View style={styles.rowBack}>
      {!showArchived && (
        <TouchableOpacity
          style={[styles.backRightBtn, styles.backRightBtnLeft]}
          onPress={() => archiveChat(item.chatId)}
        >
          <Text style={styles.backTextWhite}>Archive</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        style={[styles.backRightBtn, styles.backRightBtnRight]}
        onPress={() => confirmDelete(item.chatId)}
      >
        <Text style={styles.backTextWhite}>Delete</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>

      <View style={styles.toggleRow}>
        <TouchableOpacity
          onPress={() => setShowArchived(false)}
          style={[styles.toggleBtn, !showArchived && styles.toggleActive]}
        >
          <Text style={[styles.toggleText, !showArchived && styles.toggleTextActive]}>
            💬 Active Chats
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setShowArchived(true)}
          style={[styles.toggleBtn, showArchived && styles.toggleActive]}
        >
          <Text style={[styles.toggleText, showArchived && styles.toggleTextActive]}>
            📦 Archived Chats
          </Text>
        </TouchableOpacity>
      </View>


      <SwipeListView
        data={chats}
        renderItem={renderItem}
        renderHiddenItem={renderHiddenItem}
        rightOpenValue={-150}
        disableRightSwipe
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {showArchived ? 'No archived chats yet.' : 'No active chats yet.'}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFDF6',
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: '#FAF6E9',
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 50,
    marginBottom: 20,
  },

  toggleBtn: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
  },

  toggleActive: {
    backgroundColor: '#222831',
  },

  toggleText: {
    fontSize: 14,
    color: '#000',
    fontFamily: 'NotoSans-Bold'
  },

  toggleTextActive: {
    color: '#F8FAFC',
    fontFamily: 'NotoSans-Bold',
    fontWeight: 'bold',
  },

  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFDF6',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomColor: '#334155',
    borderBottomWidth: 1,

  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginRight: 12,
  },
  avatarFallback: {
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#F8FAFC',
    fontWeight: 'bold',
    fontSize: 18,
  },
  chatDetails: {
    flex: 1,
  },
  username: {
    fontSize: 16,
    color: '#000',
    fontWeight: '600',
  },
  message: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 2,
  },
  time: {
    fontSize: 12,
    color: '#64748B',
    marginLeft: 8,
  },
  emptyText: {
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 30,
    fontSize: 16,
  },
  rowBack: {
    alignItems: 'center',
    backgroundColor: '#FFFDF6',
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingRight: 15,
    paddingVertical: 22,
  },
  backRightBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 75,

  },
  backRightBtnLeft: {
    backgroundColor: '#4B5563',
    right: 75,
  },
  backRightBtnRight: {
    backgroundColor: '#DC2626',
    right: 0,
  },
  backTextWhite: {
    color: '#FFF',
  },
});
