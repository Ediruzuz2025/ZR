import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../firebase/config'; // your Firebase config

const HF_API_TOKEN = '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';

const HF_EMBEDDING_URL =
  'https://router.huggingface.co/hf-inference/models/intfloat/multilingual-e5-large/pipeline/feature-extraction';

const HF_CHAT_URL = 'https://router.huggingface.co/v1/chat/completions';

// ===== Embedding Function =====
async function embedText(text) {
  const res = await fetch(HF_EMBEDDING_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${HF_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ inputs: text }),
  });
  const data = await res.json();
  return data[0];
}

// ===== Chat Model Function =====
async function queryLLM(prompt) {
  const res = await fetch(HF_CHAT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${HF_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: 'You are a helpful assistant for the Zuzuride app.' },
        { role: 'user', content: prompt },
      ],
      model: 'HuggingFaceTB/SmolLM3-3B:hf-inference',
    }),
  });
  const data = await res.json();
  return (
    data?.choices?.[0]?.message?.content ||
    'Sorry, I could not generate an answer.'
  );
}

// ===== Cosine Similarity =====
function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length) return 0;
  let dot = 0,
    normA = 0,
    normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] ** 2;
    normB += vecB[i] ** 2;
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function cleanBotResponse(text) {
  // Remove all <tag>...</tag> or self-closing <tag/> patterns
  return text.replace(/<[^>]+>/g, '').trim();
}

export default function ZuzuChat() {
  const [messages, setMessages] = useState([
    { id: 'bot-1', sender: 'bot', text: 'Hi! Ask me anything about Zuzuride.' },
  ]);
  const [input, setInput] = useState('');
  const [articles, setArticles] = useState([]);
  const flatListRef = useRef();

  // ===== Fetch Support Articles from Firebase =====
  useEffect(() => {
    const fetchArticles = async () => {
      const snap = await getDocs(collection(db, 'supportArticles')); // Change to your actual collection
      const docs = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setArticles(docs);
    };
    fetchArticles();
  }, []);

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMessage = { id: `user-${Date.now()}`, sender: 'user', text: input.trim() };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');

    try {
      // 1. Embed user query
      const questionEmbedding = await embedText(userMessage.text);

      // 2. Score against Firebase articles (using stored embedding)
      const scoredDocs = articles
        .map((doc) => ({
          ...doc,
          score: cosineSimilarity(questionEmbedding, doc.embedding),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 3); // top 3 articles

      // 3. Create context
      const contextText = scoredDocs
        .map((d) => `Title: ${d.title}\nContent:\n${d.content}`)
        .join('\n\n---\n\n');

      const prompt = `
Use ONLY the following context to answer the user's question.
If the answer is not in the context, say "Sorry, I don't have that information."

Context:
${contextText}

Question:
${userMessage.text}
`;

      // 4. Get AI answer
      const rawAnswer = await queryLLM(prompt);
      const answer = cleanBotResponse(rawAnswer);
      console.log(answer);
      const botMessage = { id: `bot-${Date.now()}`, sender: 'bot', text: answer };
      setMessages((prev) => [...prev, botMessage]);

      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      console.error(e);
      setMessages((prev) => [
        ...prev,
        { id: `bot-${Date.now()}`, sender: 'bot', text: 'Sorry, I could not get a response.' },
      ]);
    }
  };

  const renderItem = ({ item }) => {
    const isUser = item.sender === 'user';
    return (
      <View style={[styles.messageContainer, isUser ? styles.userMessage : styles.botMessage]}>
        <Text style={[styles.messageText, { color: isUser ? '#fff' : '#000' }]}>{item.text}</Text>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.chatContent}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Type your question..."
          value={input}
          onChangeText={setInput}
          onSubmitEditing={sendMessage}
          returnKeyType="send"
        />
        <TouchableOpacity onPress={sendMessage} style={styles.sendButton}>
          <Text style={{ color: '#fff', fontWeight: '600' }}>Send</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  chatContent: { padding: 16, paddingBottom: 80 },
  messageContainer: {
    maxWidth: '80%',
    marginVertical: 6,
    padding: 12,
    borderRadius: 18,
  },
  userMessage: {
    backgroundColor: '#000',
    alignSelf: 'flex-end',
    borderTopRightRadius: 4,
  },
  botMessage: {
    backgroundColor: '#e5e7eb',
    alignSelf: 'flex-start',
    borderTopLeftRadius: 4,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  inputRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: '#f9fafb',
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
});
