import { db, auth } from "./firebase-auth.js";
import {
  collection, doc, getDocs, getDoc, query, where,
  addDoc, setDoc, updateDoc, onSnapshot, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

// Constants
const DEFAULT_FILTER = 'all';
const EMOJI_CATEGORIES = {
  smileys: ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎', '🤓', '🧐'],
  gestures: ['👋', '🤚', '🖐', '✋', '🖖', '👌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🦾', '🦿', '🦵', '🦶'],
  hearts: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟'],
  celebrations: ['🎉', '🎊', '🎈', '🎁', '🎀', '🎂', '🍰', '🧁', '🎃', '🎄', '🎆', '🎇', '🧨', '✨', '🎋', '🎍', '🎎', '🎏', '🎐', '🎑', '🧧', '🏮', '🎗️', '🎟️', '🎫', '🏆', '🥇', '🥈', '🥉'],
  objects: ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓', '🏸', '🏒', '🏑', '🥍', '🏏', '⛳', '🪁', '🏹', '🎣', '🤿', '🥊', '🥋', '🎽', '🛹', '🛼', '⛸️', '🥌', '🎿', '⛷️', '🏂']
};

const DEFAULT_RESPONSES = [
  'That\'s interesting! Tell me more 😊',
  'Absolutely! I completely agree',
  'Sounds good to me!',
  'Let me think about that...',
  'Great idea! 🎉',
  'I see what you mean',
  'Perfect! When should we start?',
  'Thanks for sharing that!'
];

// State Management
let currentUser = null;
let currentUserDocId = null;
let state = {
  currentChatId: null,
  selectedMessageId: null,
  replyingTo: null,
  isRecording: false,
  recordingStartTime: null,
  recordingInterval: null,
  currentFilter: DEFAULT_FILTER,
  settings: {
    notifications: true,
    sound: true,
    receipts: true,
    status: true,
    typing: true,
    animations: true
  }
};

let conversations = [];
let currentMessages = [];

// Cache for frequently accessed data
const userCache = new Map();
const chatCache = new Map();

// ==================== INITIALIZATION ====================

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  try {
    const q = query(collection(db, "users"), where("email", "==", user.email));
    const snap = await getDocs(q);

    if (snap.empty) {
      alert("User not found in Firestore users collection");
      return;
    }

    const docSnap = snap.docs[0];
    currentUser = docSnap.data();
    currentUserDocId = docSnap.id;
    userCache.set(currentUser.id, currentUser);

    await Promise.all([loadVisibleUsers(), loadUserChats()]);
  } catch (error) {
    console.error("Auth state change error:", error);
    showToast("Error loading user data");
  }
});

// ==================== CORE FUNCTIONS ====================

async function loadVisibleUsers() {
  try {
    let userQueries = [];

    switch (currentUser.role) {
      case "admin":
        userQueries = await getAdminQueries();
        break;
      case "teacher":
        userQueries = await getTeacherQueries();
        break;
      case "student":
        userQueries = await getStudentQueries();
        break;
      case "parent":
        userQueries = await getParentQueries();
        break;
      default:
        conversations = [];
        renderConversations();
        return;
    }

    const allSnaps = await Promise.all(userQueries.map(q => getDocs(q)));
    conversations = processMultipleSnapshots(allSnaps);
    conversations.sort((a, b) => a.name.localeCompare(b.name));
    
    renderConversations();
  } catch (error) {
    console.error("Error loading visible users:", error);
    showToast("Error loading users. Please try again.");
  }
}

// ==================== QUERY BUILDERS ====================

async function getAdminQueries() {
  return [
    query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("isActive", "==", true)
    )
  ];
}

async function getTeacherQueries() {
  const teacherClassNames = currentUser.className || [];
  const queries = [
    query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("role", "==", "teacher"),
      where("isActive", "==", true)
    )
  ];

  if (teacherClassNames.length === 0) return queries;

  // Get students in teacher's classes
  const studentsQuery = query(
    collection(db, "users"),
    where("schoolName", "==", currentUser.schoolName),
    where("role", "==", "student"),
    where("className", "array-contains-any", teacherClassNames),
    where("isActive", "==", true)
  );
  
  queries.push(studentsQuery);

  // Get parents of those students
  const studentsSnap = await getDocs(studentsQuery);
  const studentIds = studentsSnap.docs.map(doc => doc.data().id);
  
  if (studentIds.length > 0) {
    queries.push(
      query(
        collection(db, "users"),
        where("schoolName", "==", currentUser.schoolName),
        where("role", "==", "parent"),
        where("childrenIds", "array-contains-any", studentIds),
        where("isActive", "==", true)
      )
    );
  }

  return queries;
}

async function getStudentQueries() {
  const studentClassNames = currentUser.className || [];
  
  if (studentClassNames.length === 0) {
    console.warn("Student has no classes assigned");
    return [];
  }

  const queries = [
    // Classmates
    query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("role", "==", "student"),
      where("className", "array-contains-any", studentClassNames),
      where("isActive", "==", true)
    ),
    // Teachers
    query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("role", "==", "teacher"),
      where("className", "array-contains-any", studentClassNames),
      where("isActive", "==", true)
    )
  ];

  // Parents (try multiple approaches)
  const parentQueries = [];
  
  if (currentUser.parentIds?.length > 0) {
    parentQueries.push(
      query(
        collection(db, "users"),
        where("schoolName", "==", currentUser.schoolName),
        where("role", "==", "parent"),
        where("id", "in", currentUser.parentIds),
        where("isActive", "==", true)
      )
    );
  }

  parentQueries.push(
    query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("role", "==", "parent"),
      where("childrenIds", "array-contains", currentUser.id),
      where("isActive", "==", true)
    )
  );

  // Use first non-empty parent query
  for (const parentQuery of parentQueries) {
    const snap = await getDocs(parentQuery);
    if (!snap.empty) {
      queries.push(parentQuery);
      break;
    }
  }

  return queries;
}

async function getParentQueries() {
  const parentChildrenIds = currentUser.childrenIds || [];
  
  if (parentChildrenIds.length === 0) {
    console.warn("Parent has no children assigned");
    return [];
  }

  const queries = [
    // Their children
    query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("role", "==", "student"),
      where("id", "in", parentChildrenIds),
      where("isActive", "==", true)
    )
  ];

  // Get children's classes for teacher queries
  const childrenSnap = await getDocs(queries[0]);
  const childrenClasses = new Set();
  
  childrenSnap.forEach(doc => {
    const childClasses = doc.data().className || [];
    childClasses.forEach(className => childrenClasses.add(className));
  });

  const childrenClassesArray = Array.from(childrenClasses);
  
  if (childrenClassesArray.length > 0) {
    queries.push(
      query(
        collection(db, "users"),
        where("schoolName", "==", currentUser.schoolName),
        where("role", "==", "teacher"),
        where("className", "array-contains-any", childrenClassesArray),
        where("isActive", "==", true)
      )
    );
  }

  return queries;
}

// ==================== HELPER FUNCTIONS ====================

function processUsers(snap) {
  return snap.docs
    .filter(d => d.data().id !== currentUser.id)
    .map(d => createConversationObject(d.data()));
}

function processMultipleSnapshots(snapshots) {
  const uniqueUsers = new Map();
  
  snapshots.forEach(snap => {
    snap.docs.forEach(doc => {
      const userData = doc.data();
      if (userData.id !== currentUser.id && !uniqueUsers.has(userData.id)) {
        userCache.set(userData.id, userData);
        uniqueUsers.set(userData.id, createConversationObject(userData));
      }
    });
  });
  
  return Array.from(uniqueUsers.values());
}

function createConversationObject(userData) {
  const nameParts = userData.name.split(" ");
  const initials = nameParts.length >= 2 
    ? (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase()
    : nameParts[0].substring(0, 2).toUpperCase();
  
  const gradientMap = {
    teacher: "gradient-2",
    student: "gradient-3",
    parent: "gradient-4",
    admin: "gradient-5"
  };
  
  return {
    id: userData.id,
    name: userData.name,
    initials,
    gradient: gradientMap[userData.role] || "gradient-1",
    lastMessage: "",
    time: "",
    unread: 0,
    online: true,
    type: "personal",
    role: userData.role,
    email: userData.email
  };
}

function generateChatId(id1, id2) {
  return [id1, id2].sort().join("_");
}

// ==================== CHAT MANAGEMENT ====================

async function openOrCreateChat(otherUserId) {
  const chatId = generateChatId(currentUser.id, otherUserId);
  state.currentChatId = chatId;

  // Check cache first
  if (chatCache.has(chatId)) {
    loadMessages(chatId);
    updateChatHeader(otherUserId);
    return;
  }

  const chatRef = doc(db, "chats", chatId);
  const chatSnap = await getDoc(chatRef);

  if (!chatSnap.exists()) {
    const otherUserData = await fetchUserById(otherUserId);
    const otherUserName = otherUserData?.name || "Unknown User";
    
    await setDoc(chatRef, {
      chatId,
      chatType: "direct",
      chatName: otherUserName,
      participants: [currentUser.id, otherUserId],
      schoolId: currentUser.schoolName,
      createdBy: currentUser.id,
      createdAt: serverTimestamp(),
      isArchived: false,
      lastMessage: "",
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    
    chatCache.set(chatId, { chatId, chatName: otherUserName });
  } else {
    chatCache.set(chatId, chatSnap.data());
  }

  loadMessages(chatId);
  updateChatHeader(otherUserId);
}

async function fetchUserById(userId) {
  // Check cache first
  if (userCache.has(userId)) {
    return userCache.get(userId);
  }

  try {
    const q = query(
      collection(db, "users"),
      where("id", "==", userId),
      where("schoolName", "==", currentUser.schoolName)
    );
    const snap = await getDocs(q);
    
    if (!snap.empty) {
      const userData = snap.docs[0].data();
      userCache.set(userId, userData);
      return userData;
    }
    return null;
  } catch (error) {
    console.error("Error fetching user:", error);
    return null;
  }
}

function loadMessages(chatId) {
  const msgRef = collection(db, "chats", chatId, "messages");
  const q = query(msgRef, orderBy("createdAt"));

  const unsubscribe = onSnapshot(q, snap => {
    currentMessages = snap.docs.map(doc => {
      const m = doc.data();
      return {
        id: doc.id,
        type: m.senderId === currentUser.id ? "sent" : "received",
        text: m.text,
        time: m.createdAt?.toDate().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit"
        })
      };
    });

    renderMessages();
  });

  // Store unsubscribe function for cleanup
  state.currentChatUnsubscribe = unsubscribe;
}

// ==================== UI RENDERING ====================

function renderConversations() {
  const container = document.getElementById('conversations');
  if (!container) return;

  const filtered = conversations.filter(conv => {
    switch (state.currentFilter) {
      case 'all': return true;
      case 'unread': return conv.unread > 0;
      default: return conv.type === state.currentFilter;
    }
  });

  container.innerHTML = filtered.map(conv => `
    <div class="conversation-item ${conv.id === getOtherUserIdFromChat() ? 'active' : ''}" 
         onclick="selectConversation('${conv.id}')"
         data-type="${conv.type}"
         data-role="${conv.role}">
      <div class="avatar ${conv.gradient}">
        <div class="avatar-initials">${conv.initials}</div>
        ${conv.online ? '<div class="online-indicator"></div>' : ''}
      </div>
      <div class="conversation-content">
        <div class="conversation-top">
          <div class="conversation-name">${conv.name} <span class="user-role-badge">${conv.role}</span></div>
          <div class="conversation-time">${conv.time}</div>
        </div>
        <div class="conversation-preview">${conv.lastMessage || 'No messages yet'}</div>
      </div>
      ${conv.unread > 0 ? `<div class="unread-badge">${conv.unread}</div>` : ''}
    </div>
  `).join('');
}

function getOtherUserIdFromChat() {
  if (!state.currentChatId) return null;
  const [id1, id2] = state.currentChatId.split("_");
  return id1 === currentUser.id ? id2 : id1;
}

function selectConversation(userId) {
  // Cleanup previous chat listener
  if (state.currentChatUnsubscribe) {
    state.currentChatUnsubscribe();
  }

  openOrCreateChat(String(userId));
  
  // Update UI
  document.querySelectorAll('.conversation-item').forEach(item => {
    item.classList.remove('active');
  });
  
  const clickedItem = document.querySelector(`[onclick*="selectConversation('${userId}')"]`);
  if (clickedItem) {
    clickedItem.classList.add('active');
  }

  updateChatHeader(userId);
}

function updateChatHeader(userId) {
  const otherUserId = userId || getOtherUserIdFromChat();
  if (!otherUserId) return;

  const conv = conversations.find(c => c.id === otherUserId);
  const nameEl = document.getElementById('currentChatName');
  const avatarEl = document.getElementById('currentChatAvatar');

  if (!nameEl || !avatarEl) return;

  if (conv) {
    nameEl.textContent = conv.name;
    avatarEl.className = `avatar ${conv.gradient}`;
    avatarEl.innerHTML = `
      <div class="avatar-initials">${conv.initials}</div>
      ${conv.online ? '<div class="online-indicator"></div>' : ''}
    `;
  } else {
    // Fetch from cache or Firestore
    fetchUserById(otherUserId).then(userData => {
      if (userData) {
        nameEl.textContent = userData.name;
        const initials = userData.name.split(" ").map(x => x[0]).join("");
        avatarEl.className = `avatar gradient-1`;
        avatarEl.innerHTML = `<div class="avatar-initials">${initials}</div>`;
      }
    });
  }
}

function searchConversations(query) {
  const searchTerm = query.toLowerCase();
  document.querySelectorAll('.conversation-item').forEach(item => {
    const name = item.querySelector('.conversation-name').textContent.toLowerCase();
    const preview = item.querySelector('.conversation-preview').textContent.toLowerCase();
    item.style.display = name.includes(searchTerm) || preview.includes(searchTerm) ? 'flex' : 'none';
  });
}

// ==================== MESSAGE FUNCTIONS ====================

async function sendMessage() {
  const input = document.getElementById("messageInput");
  const text = input.value.trim();
  
  if (!text || !state.currentChatId) return;

  try {
    const chatRef = doc(db, "chats", state.currentChatId);
    const chatSnap = await getDoc(chatRef);
    
    if (!chatSnap.exists()) {
      showToast("Chat not found");
      return;
    }

    const chat = chatSnap.data();
    const receiverIds = chat.participants.filter(id => id !== currentUser.id);

    await Promise.all([
      addDoc(collection(db, "chats", state.currentChatId, "messages"), {
        chatId: state.currentChatId,
        text,
        senderId: currentUser.id,
        senderRole: currentUser.role,
        receiverIds,
        schoolId: currentUser.schoolName,
        attachments: [],
        readBy: [currentUser.id],
        isDeleted: false,
        createdAt: serverTimestamp()
      }),
      updateDoc(chatRef, {
        lastMessage: text,
        lastMessageAt: serverTimestamp()
      })
    ]);

    input.value = "";
    autoResizeTextarea(input);
  } catch (error) {
    console.error("Error sending message:", error);
    showToast("Failed to send message");
  }
}

// ==================== UTILITY FUNCTIONS ====================

function getCurrentTime() {
  return new Date().toLocaleTimeString('en-US', { 
    hour: 'numeric', 
    minute: '2-digit' 
  });
}

function formatFileSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  
  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

function showToast(message, duration = 3000) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  
  toast.textContent = message;
  toast.classList.add('active');
  
  setTimeout(() => {
    toast.classList.remove('active');
  }, duration);
}

// ==================== EVENT LISTENERS ====================

function setupEventListeners() {
  // Emoji picker click outside
  document.addEventListener('click', (event) => {
    const picker = document.getElementById('emojiPicker');
    const emojiBtn = event.target.closest('[onclick*="toggleEmojiPicker"]');
    
    if (picker && picker.classList.contains('active') && 
        !picker.contains(event.target) && !emojiBtn) {
      picker.classList.remove('active');
    }
  });

  // Context menu click outside
  document.addEventListener('click', (event) => {
    const menu = document.getElementById('contextMenu');
    if (menu && menu.classList.contains('active') && !menu.contains(event.target)) {
      hideContextMenu();
    }
  });

  // Responsive layout
  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      const sidebar = document.getElementById('sidebar');
      if (sidebar && window.innerWidth > 768) {
        sidebar.classList.remove('mobile-open');
      }
    }, 250);
  });

  // Touch events for mobile
  setupTouchEvents();
}

function setupTouchEvents() {
  const messagesContainer = document.getElementById('messagesContainer');
  if (!messagesContainer) return;

  let longPressTimeout;
  
  messagesContainer.addEventListener('touchstart', (e) => {
    const messageEl = e.target.closest('.message');
    if (messageEl) {
      const messageId = parseInt(messageEl.dataset.messageId);
      longPressTimeout = setTimeout(() => {
        const rect = messageEl.getBoundingClientRect();
        showContextMenu({
          preventDefault: () => {},
          pageX: rect.left + rect.width / 2,
          pageY: rect.top + rect.height / 2
        }, messageId);
      }, 500);
    }
  });

  messagesContainer.addEventListener('touchend', () => clearTimeout(longPressTimeout));
  messagesContainer.addEventListener('touchmove', () => clearTimeout(longPressTimeout));
}

// ==================== INITIALIZATION ====================

function init() {
  // Check if user is logged in
  const userName = localStorage.getItem('userName');
  const currentChatName = document.getElementById('currentChatName');
  
  if (userName && currentChatName) {
    currentChatName.textContent = userName;
  } else if (!auth.currentUser) {
    window.location.href = "login.html";
    return;
  }

  renderConversations();
  renderMessages();
  populateEmojiPicker('smileys');
  setupEventListeners();
}

// ==================== WINDOW EXPORTS ====================

// Only expose necessary functions to global scope
const exposedFunctions = {
  handleInputKeydown,
  autoResizeTextarea,
  searchConversations,
  selectConversation,
  sendMessage,
  toggleEmojiPicker,
  filterChats,
  startNewChat,
  // Add other functions that need to be called from HTML
};

Object.assign(window, exposedFunctions);

// Initialize the app
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// Note: I've removed the loadUserChats function reference since it wasn't defined in your original code
// You'll need to implement it or remove the call from auth.onAuthStateChanged