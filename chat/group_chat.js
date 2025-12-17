import { 
  auth, db, onAuthStateChanged, collection, addDoc, doc, setDoc, updateDoc,
  serverTimestamp, onSnapshot, query, orderBy 
} from "../firebase-auth.js";

let currentUser;
let currentGroup = null;

// Elements
const createGroupBtn = document.getElementById('createGroupBtn');
const groupNameInput = document.getElementById('groupNameInput');
const nextBtn = document.getElementById('nextBtn');
const membersListDiv = document.getElementById('membersList');
const finalCreateBtn = document.getElementById('finalCreateBtn');
const groupsContainer = document.getElementById('groupsContainer');

const chatHeader = document.getElementById('chat-header');
const messagesDiv = document.getElementById('messages');
const chatInputDiv = document.getElementById('chat-input');
const messageInput = document.getElementById('messageInput');

let users = [];
const storedUsers = localStorage.getItem('groupChatUsers');
if (storedUsers) users = JSON.parse(storedUsers);

let selectedMembers = [];
let groupName = "";

createGroupBtn.onclick = () => {
  groupNameInput.style.display = 'block';
  nextBtn.style.display = 'block';
};

nextBtn.onclick = () => {
  groupName = groupNameInput.value.trim();
  if (!groupName) {
    alert("Enter group name");
    return;
  }

  membersListDiv.innerHTML = "";
  membersListDiv.style.display = 'block';

  users.forEach(email => {
    if (email === currentUser.email) return;

    const div = document.createElement('div');
    div.className = 'member-card';
    div.textContent = email;

    div.onclick = () => {
      if (selectedMembers.includes(email)) {
        selectedMembers = selectedMembers.filter(e => e !== email);
        div.classList.remove('selected');
      } else {
        selectedMembers.push(email);
        div.classList.add('selected');
      }
    };

    membersListDiv.appendChild(div);
  });

  finalCreateBtn.style.display = 'block';
};


// Auth check
onAuthStateChanged(auth, user => {
  if (!user) return window.location.href = "login.html";
  currentUser = user;

  // Load real-time groups from Firestore
  const chatsRef = collection(db, 'chats');
  const q = query(chatsRef, orderBy('lastMessageAt'));
  onSnapshot(q, snapshot => {
    groupsContainer.innerHTML = "";
    snapshot.forEach(docSnap => {
      const data = docSnap.data();
      if (data.chatType === "group" && data.participants.includes(currentUser.email)) {
        const groupDiv = document.createElement('div');
        groupDiv.className = 'group-item';
        groupDiv.textContent = data.chatName;
        groupDiv.onclick = () => openGroupChat(docSnap.id, data.chatName, data.participants);
        groupsContainer.appendChild(groupDiv);
      }
    });
  });
});

// UI Handlers
// Create group in Firestore
finalCreateBtn.addEventListener('click', async () => {
  if (!groupName || selectedMembers.length === 0) {
    alert("Enter group name and add members");
    return;
  }

  // Add current user to participants
  const participants = [...selectedMembers, currentUser.email];

  // Create a new group chat in Firestore
  const chatRef = await addDoc(collection(db, 'chats'), {
    chatName: groupName,
    chatType: "group",
    createdBy: currentUser.email,
    participants: participants,
    lastMessage: "",
    lastMessageAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    schoolId: "school_01",
    isArchived: false
  });

  // Open the newly created group
  openGroupChat(chatRef.id, groupName, participants);

  // Reset UI
  groupNameInput.value = '';
  groupNameInput.style.display = 'none';
  nextBtn.style.display = 'none';
  membersListDiv.style.display = 'none';
  finalCreateBtn.style.display = 'none';
  selectedMembers = [];
});

// Open group chat
let unsubscribeMessages = null;
function openGroupChat(chatId, name, members) {
  currentGroup = { id: chatId, name, members };
  chatHeader.textContent = name;
  messagesDiv.innerHTML = '';
  chatInputDiv.style.display = 'flex';

  // Listen for messages in real-time
  const messagesRef = collection(db, 'chats', chatId, 'messages');
  const q = query(messagesRef, orderBy('createdAt'));
  if (unsubscribeMessages) unsubscribeMessages();
  unsubscribeMessages = onSnapshot(q, snapshot => {
    messagesDiv.innerHTML = '';
    snapshot.forEach(docSnap => {
      const msg = docSnap.data();
      const div = document.createElement('div');
      div.classList.add('message', msg.senderId === currentUser.email ? 'sent' : 'received');
      div.textContent = msg.text;
      messagesDiv.appendChild(div);
    });
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  });
}

// Send message
document.getElementById('sendBtn').onclick = async () => {
  const text = messageInput.value.trim();
  if (!text || !currentGroup) return;

  const messagesRef = collection(db, 'chats', currentGroup.id, 'messages');
  await addDoc(messagesRef, {
    text: text,
    senderId: currentUser.email,
    senderRole: "student",
    createdAt: serverTimestamp(),
    attachments: [],
    readBy: [],
    isDeleted: false,
  });

  // Update last message in group
  const chatDocRef = doc(db, 'chats', currentGroup.id);
  await updateDoc(chatDocRef, {
    lastMessage: text,
    lastMessageAt: serverTimestamp()
  });

  messageInput.value = '';
};