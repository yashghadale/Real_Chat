import { db, auth } from "./firebase-auth.js";
import {
  collection, doc, getDocs, getDoc, query, where,
  addDoc, setDoc, updateDoc, onSnapshot, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

import { uploadFile } from "./storage-service.js";

// ==================== CONSTANTS & CONFIGURATION ====================
const CONFIG = {
  DEFAULT_FILTER: 'all',
  DEFAULT_RESPONSES: [
    'That\'s interesting! Tell me more 😊',
    'Absolutely! I completely agree',
    'Sounds good to me!',
    'Let me think about that...',
    'Great idea! 🎉',
    'I see what you mean',
    'Perfect! When should we start?',
    'Thanks for sharing that!'
  ],
  EMOJI_CATEGORIES: {
    smileys: ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎', '🤓', '🧐'],
    gestures: ['👋', '🤚', '🖐', '✋', '🖖', '👌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🦾', '🦿', '🦵', '🦶'],
    hearts: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟'],
    celebrations: ['🎉', '🎊', '🎈', '🎁', '🎀', '🎂', '🍰', '🧁', '🎃', '🎄', '🎆', '🎇', '🧨', '✨', '🎋', '🎍', '🎎', '🎏', '🎐', '🎑', '🧧', '🏮', '🎗️', '🎟️', '🎫', '🏆', '🥇', '🥈', '🥉'],
    objects: ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓', '🏸', '🏒', '🏑', '🥍', '🏏', '⛳', '🪁', '🏹', '🎣', '🤿', '🥊', '🥋', '🎽', '🛹', '🛼', '⛸️', '🥌', '🎿', '⛷️', '🏂']
  },
  ROLE_GRADIENTS: {
    teacher: "gradient-2",
    student: "gradient-3",
    parent: "gradient-4",
    admin: "gradient-5"
  }
};

// ==================== STATE MANAGEMENT ====================
let currentUser = null;
let currentUserDocId = null;
let conversations = [];
let currentMessages = [];
const userCache = new Map();
const chatCache = new Map();

const state = {
  currentChatId: null,
  selectedMessageId: null,
  replyingTo: null,
  isRecording: false,
  recordingStartTime: null,
  recordingInterval: null,
  currentFilter: CONFIG.DEFAULT_FILTER,
  currentChatUnsubscribe: null,
  settings: {
    notifications: true,
    sound: true,
    receipts: true,
    status: true,
    typing: true,
    animations: true
  }
};

// ==================== INITIALIZATION ====================
auth.onAuthStateChanged(async (user) => {
  console.log("Auth state changed. User:", user ? user.email : "No user");
  
  if (!user) {
        console.log("No authenticated user - redirecting to login");
        
        // Redirect immediately to login page
        window.location.href = "login.html";
        return;
    }

  try {
    console.log("Fetching user data from Firestore for:", user.email);
    const q = query(collection(db, "users"), where("email", "==", user.email));
    const snap = await getDocs(q);

    if (snap.empty) {
      console.error("User not found in Firestore users collection");
      showToast("User data not found. Please contact administrator.");
      
      // Sign out and redirect
      await auth.signOut();
      localStorage.clear();
      window.location.href = "login.html";
      return;
    }

    const docSnap = snap.docs[0];
    currentUser = docSnap.data();
    currentUserDocId = docSnap.id;
    userCache.set(currentUser.id, currentUser);
    
    console.log("Current user loaded:", currentUser);

    // Update UI with user data
    const currentChatName = document.getElementById('currentChatName');
    if (currentChatName && currentUser.name) {
      currentChatName.textContent = currentUser.name;
    }
    
    const profileName = document.getElementById('profileName');
    if (profileName && currentUser.name) {
      profileName.textContent = currentUser.name;
    }

    await loadVisibleUsers();
    await loadGroupChats();
  } catch (error) {
    console.error("Auth state change error:", error);
    showToast("Error loading user data");
  }
});

async function logout() {
    try {
        // Clean up listeners
        if (state.currentChatUnsubscribe) {
            state.currentChatUnsubscribe();
        }
        
        await auth.signOut();
        localStorage.clear();
        showToast("Logged out successfully");
        
        // Redirect to login page after a short delay
        setTimeout(() => {
            window.location.href = "login.html";
        }, 1000);
    } catch (error) {
        console.error("Logout error:", error);
        showToast("Error during logout");
    }
}

// ==================== CORE DATA FUNCTIONS ====================
async function loadVisibleUsers() {
  try {
    console.log("Current user role:", currentUser.role);
    console.log("Current user school:", currentUser.schoolName);
    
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
        console.warn("Unknown role:", currentUser.role);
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

  const studentsQuery = query(
    collection(db, "users"),
    where("schoolName", "==", currentUser.schoolName),
    where("role", "==", "student"),
    where("className", "array-contains-any", teacherClassNames),
    where("isActive", "==", true)
  );
  
  queries.push(studentsQuery);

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
    query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("role", "==", "student"),
      where("className", "array-contains-any", studentClassNames),
      where("isActive", "==", true)
    ),
    query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("role", "==", "teacher"),
      where("className", "array-contains-any", studentClassNames),
      where("isActive", "==", true)
    )
  ];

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
    query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("role", "==", "student"),
      where("id", "in", parentChildrenIds),
      where("isActive", "==", true)
    )
  ];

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

function createConversationObject(userData, isGroup = false) {
  if (isGroup) {
    // For groups
    return {
      id: userData.chatId,
      name: userData.chatName,
      initials: "👥",
      gradient: "gradient-2",
      lastMessage: userData.lastMessage || "",
      time: userData.lastMessageAt?.toDate ? 
        formatTime(userData.lastMessageAt.toDate()) : "",
      unread: 0,
      online: false,
      type: "group",
      role: "group",
      email: "",
      isGroupAdmin: userData.groupAdmins?.includes(currentUser.id) || false
    };
  } else {
    // For personal chats (existing code)
    const nameParts = userData.name.split(" ");
    const initials = nameParts.length >= 2 
      ? (nameParts[0][0] + nameParts[nameParts.length - 1][0]).toUpperCase()
      : nameParts[0].substring(0, 2).toUpperCase();
    
    return {
      id: userData.id,
      name: userData.name,
      initials,
      gradient: CONFIG.ROLE_GRADIENTS[userData.role] || "gradient-1",
      lastMessage: "",
      time: "",
      unread: 0,
      online: true,
      type: "personal",
      role: userData.role,
      email: userData.email
    };
  }
}

function generateChatId(id1, id2) {
  return [id1, id2].sort().join("_");
}

// ==================== GROUP CHAT FUNCTIONS ====================

let groupParticipants = [];
let selectedGroupParticipants = new Set();

function openGroupCreateModal() {
  const modal = document.getElementById('groupCreateModal');
  if (!modal) return;
  
  // Reset state - we need to use the actual user data from userCache
  groupParticipants = Array.from(userCache.values())
    .filter(user => user.id !== currentUser.id) // Exclude current user
    .map(user => ({
      id: user.id, // This is the actual user ID
      name: user.name,
      role: user.role,
      gradient: CONFIG.ROLE_GRADIENTS[user.role] || "gradient-1",
      initials: user.name.split(" ").map(n => n[0]).join("").toUpperCase().substring(0, 2)
    }));
  
  selectedGroupParticipants.clear();
  
  // Populate participants list
  renderParticipantsList();
  updateSelectedParticipantsUI();
  
  // Reset form
  document.getElementById('groupNameInput').value = '';
  document.getElementById('makeAdminCheckbox').checked = true;
  document.getElementById('createGroupBtn').disabled = true;
  
  // Show modal
  modal.classList.add('active');
}

function closeGroupCreateModal() {
  const modal = document.getElementById('groupCreateModal');
  if (modal) modal.classList.remove('active');
}

function renderParticipantsList() {
  const container = document.getElementById('participantsList');
  if (!container) return;
  
  container.innerHTML = groupParticipants.map(participant => {
    const isSelected = selectedGroupParticipants.has(participant.id);
    
    return `
      <div class="participant-item ${isSelected ? 'selected' : ''}" 
           onclick="toggleParticipantSelection('${participant.id}')">
        <div class="participant-info">
          <div class="participant-avatar ${participant.gradient}">
            <div class="avatar-initials" style="font-size: 12px;">${participant.initials}</div>
          </div>
          <div class="participant-details">
            <div class="participant-name">${participant.name}</div>
            <div class="participant-role">${participant.role}</div>
          </div>
        </div>
        <div class="participant-checkbox ${isSelected ? 'checked' : ''}">
          ${isSelected ? '✓' : ''}
        </div>
      </div>
    `;
  }).join('');
}

function toggleParticipantSelection(userId) {
  if (selectedGroupParticipants.has(userId)) {
    selectedGroupParticipants.delete(userId);
  } else {
    selectedGroupParticipants.add(userId);
  }
  
  renderParticipantsList();
  updateSelectedParticipantsUI();
  updateCreateButtonState();
}

function updateSelectedParticipantsUI() {
  const selectedCount = document.getElementById('selectedCount');
  const selectedChips = document.getElementById('selectedChips');
  
  if (selectedCount) {
    selectedCount.textContent = selectedGroupParticipants.size;
  }
  
  if (selectedChips) {
    selectedChips.innerHTML = Array.from(selectedGroupParticipants).map(userId => {
      const participant = groupParticipants.find(p => p.id === userId);
      if (!participant) return '';
      
      return `
        <div class="selected-chip">
          <span>${participant.name}</span>
          <button class="remove-chip" onclick="toggleParticipantSelection('${userId}')">×</button>
        </div>
      `;
    }).join('');
  }
}

function searchGroupParticipants(query) {
  try {
    const searchTerm = query.toLowerCase();
    const container = document.getElementById('participantsList');
    
    if (!container) {
      console.warn("Participants list container not found");
      return;
    }
    
    const filteredParticipants = query ? 
      groupParticipants.filter(p => 
        (p.name && p.name.toLowerCase().includes(searchTerm)) || 
        (p.role && p.role.toLowerCase().includes(searchTerm))
      ) : 
      groupParticipants;
    
    container.innerHTML = filteredParticipants.map(participant => {
      const isSelected = selectedGroupParticipants.has(participant.id);
      const safeId = participant.id.replace(/'/g, "\\'");
      
      return `
        <div class="participant-item ${isSelected ? 'selected' : ''}" 
             data-user-id="${safeId}">
          <div class="participant-info">
            <div class="participant-avatar ${participant.gradient || 'gradient-1'}">
              <div class="avatar-initials" style="font-size: 12px;">
                ${participant.initials || '??'}
              </div>
            </div>
            <div class="participant-details">
              <div class="participant-name">${participant.name || 'Unknown'}</div>
              <div class="participant-role">${participant.role || 'User'}</div>
            </div>
          </div>
          <div class="participant-checkbox ${isSelected ? 'checked' : ''}">
            ${isSelected ? '✓' : ''}
          </div>
        </div>
      `;
    }).join('');
  } catch (error) {
    console.error("Error in searchGroupParticipants:", error);
  }
}

// ==================== EVENT DELEGATION SETUP ====================
function setupEventDelegation() {
  // Participants list click delegation
  document.getElementById('participantsList')?.addEventListener('click', (e) => {
    const participantItem = e.target.closest('.participant-item');
    if (participantItem) {
      const userId = participantItem.dataset.userId;
      if (userId) toggleParticipantSelection(userId);
    }
  });

  // Conversations click delegation
  document.getElementById('conversations')?.addEventListener('click', (e) => {
    const conversationItem = e.target.closest('.conversation-item');
    if (conversationItem) {
      const chatId = conversationItem.dataset.chatId;
      if (chatId) selectConversation(chatId);
    }
  });
}


function updateCreateButtonState() {
  const groupName = document.getElementById('groupNameInput')?.value.trim();
  const createBtn = document.getElementById('createGroupBtn');
  
  if (createBtn) {
    createBtn.disabled = !groupName || selectedGroupParticipants.size === 0;
  }
}

async function createGroupFromModal() {
  const groupName = document.getElementById('groupNameInput')?.value.trim();
  const makeAdmins = document.getElementById('makeAdminCheckbox')?.checked;
  
  if (!groupName || selectedGroupParticipants.size === 0) {
    showToast("Please fill all required fields");
    return;
  }
  
  // Convert selected participants to actual user IDs
  const participants = Array.from(selectedGroupParticipants);
  
  // Validate that all selected participants exist in userCache
  const validParticipants = participants.filter(userId => {
    const user = userCache.get(userId);
    if (!user) {
      console.warn(`User ${userId} not found in cache`);
      return false;
    }
    return true;
  });
  
  if (validParticipants.length === 0) {
    showToast("No valid participants selected");
    return;
  }
  
  const admins = makeAdmins ? validParticipants : [];
  
  // Show loading state
  const createBtn = document.getElementById('createGroupBtn');
  if (createBtn) {
    createBtn.disabled = true;
    createBtn.textContent = 'Creating...';
  }
  
  const groupId = await createGroupChat(groupName, validParticipants, admins);
  
  // Reset button
  if (createBtn) {
    createBtn.disabled = false;
    createBtn.textContent = 'Create Group';
  }
  
  if (groupId) {
    closeGroupCreateModal();
    // Switch to groups filter
    filterChats('group', true);
  }
}

function updateGroupHeader(groupId) {
  let chatData = chatCache.get(groupId);
  
  // If not in cache, try to get from conversations
  if (!chatData) {
    const conversation = conversations.find(c => c.id === groupId);
    if (conversation) {
      chatData = {
        chatName: conversation.name,
        memberCount: conversation.memberCount || 0
      };
    }
  }

  const nameEl = document.getElementById('currentChatName');
  const avatarEl = document.getElementById('currentChatAvatar');
  
  if (nameEl) {
    nameEl.textContent = chatData?.chatName || "Group Chat";
  }
  
  if (avatarEl) {
    avatarEl.className = 'avatar gradient-2';
    avatarEl.innerHTML = `
      <div class="avatar-initials">👥</div>
    `;
  }
  
  // Update status to show member count
  const statusEl = document.querySelector('.online-status');
  if (statusEl) {
    if (chatData?.memberCount) {
      statusEl.textContent = `${chatData.memberCount} members`;
    } else if (chatData?.participants) {
      statusEl.textContent = `${chatData.participants.length} members`;
    } else {
      statusEl.textContent = "Group";
    }
  }
}

async function loadGroupChats() {
  try {
    // Query for groups where current user is a participant
    const groupsQuery = query(
      collection(db, "chats"),
      where("participants", "array-contains", currentUser.id),
      where("chatType", "==", "group"),
      where("isArchived", "==", false)
    );
    
    const groupsSnap = await getDocs(groupsQuery);
    
    // Create a map of existing conversation IDs for quick lookup
    const existingIds = new Set(conversations.map(c => c.id));
    
    groupsSnap.forEach(doc => {
      const chatData = doc.data();
      
      // Only add if not already in conversations
      if (!existingIds.has(chatData.chatId)) {
        const groupConv = createConversationObject(chatData, true);
        conversations.push(groupConv);
        existingIds.add(chatData.chatId);
      }
    });
    
    // Sort conversations by name
    conversations.sort((a, b) => a.name.localeCompare(b.name));
    
    renderConversations();
  } catch (error) {
    console.error("Error loading group chats:", error);
  }
}

// ==================== CHAT MANAGEMENT ====================
async function openOrCreateChat(otherUserId) {
  console.log("openOrCreateChat called with otherUserId:", otherUserId);
  
  const chatId = generateChatId(currentUser.id, otherUserId);
  state.currentChatId = chatId;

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


async function createGroupChat(groupName, participants, groupAdmins = []) {
  if (!currentUser || !currentUser.id) {
    showToast("Please log in to create a group");
    return;
  }
  
  if (!groupName || groupName.trim() === "") {
    showToast("Please enter a group name");
    return;
  }
  
  if (participants.length < 2) {
    showToast("Group must have at least 2 participants");
    return;
  }
  
  // Add current user to participants if not already included
  const allParticipants = [...new Set([currentUser.id, ...participants])];
  
  // Set group admins (default: creator is admin)
  const admins = groupAdmins.length > 0 ? groupAdmins : [currentUser.id];
  
  // Generate unique group ID - use a more consistent method
  const groupId = 'group_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  
  try {
    // First check if group already exists (to prevent duplicates)
    const existingGroupsQuery = query(
      collection(db, "chats"),
      where("chatType", "==", "group"),
      where("chatName", "==", groupName.trim()),
      where("participants", "array-contains", currentUser.id)
    );
    
    const existingGroups = await getDocs(existingGroupsQuery);
    
    if (!existingGroups.empty) {
      // Group with same name already exists for current user
      const existingGroup = existingGroups.docs[0];
      showToast(`Group "${groupName}" already exists`);
      
      // Open the existing group instead
      state.currentChatId = existingGroup.id;
      loadMessages(existingGroup.id);
      
      // Update UI
      const groupData = existingGroup.data();
      updateGroupHeader(existingGroup.id);
      
      return existingGroup.id;
    }
    
    // Create new group
    const chatRef = doc(db, "chats", groupId);
    
    await setDoc(chatRef, {
      chatId: groupId,
      chatType: "group",
      chatName: groupName.trim(),
      participants: allParticipants,
      groupAdmins: admins,
      createdBy: currentUser.id,
      schoolId: currentUser.schoolName,
      createdAt: serverTimestamp(),
      isArchived: false,
      lastMessage: "",
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      memberCount: allParticipants.length
    });
    
    console.log("Group created successfully:", groupId);
    
    // Create group conversation object
    const groupConversation = {
      id: groupId,
      name: groupName.trim(),
      initials: "👥",
      gradient: "gradient-2",
      lastMessage: "",
      time: formatTime(new Date()),
      unread: 0,
      online: false,
      type: "group",
      role: "group",
      email: "",
      isGroupAdmin: true,
      memberCount: allParticipants.length
    };
    
    // Add to conversations array immediately
    conversations.push(groupConversation);
    
    // Add to cache
    chatCache.set(groupId, {
      chatId: groupId,
      chatName: groupName.trim(),
      chatType: "group",
      participants: allParticipants,
      groupAdmins: admins,
      memberCount: allParticipants.length
    });
    
    state.currentChatId = groupId;
    
    // Load messages for this group
    loadMessages(groupId);
    
    // Update UI
    updateGroupHeader(groupId);
    
    // Re-render conversations to show the new group
    renderConversations();
    
    // Mark the group as active in sidebar
    document.querySelectorAll('.conversation-item').forEach(item => {
      item.classList.remove('active');
    });
    
    showToast(`Group "${groupName}" created successfully!`);
    return groupId;
    
  } catch (error) {
    console.error("Error creating group:", error);
    showToast(`Failed to create group: ${error.message}`);
    return null;
  }
}

async function fetchUserById(userId) {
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
  console.log("loadMessages called for chatId:", chatId);
  
  if (state.currentChatUnsubscribe) {
    state.currentChatUnsubscribe();
  }

  const msgRef = collection(db, "chats", chatId, "messages");
  const q = query(msgRef, orderBy("createdAt", "asc"));

  state.currentChatUnsubscribe = onSnapshot(q, (snap) => {
    console.log("Messages snapshot received, doc count:", snap.docs.length);
    
    // Get other user ID for personal chats
    const isPersonalChat = !chatId.startsWith('group_');
    let otherUserIdForChat = null;
    
    if (isPersonalChat && currentUser) {
      const [id1, id2] = chatId.split("_");
      otherUserIdForChat = id1 === currentUser.id ? id2 : id1;
    }
    
    // Group messages by date
    const messagesByDate = new Map();
    currentMessages = [];
    
    snap.docs.forEach(doc => {
      const m = doc.data();
      const messageType = m.senderId === currentUser.id ? "sent" : "received";
      
      // Get message date and time
      let messageDate = new Date();
      let timeStr = "Just now";
      
      if (m.createdAt?.toDate) {
        try {
          messageDate = m.createdAt.toDate();
          timeStr = messageDate.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
          });
        } catch (e) {
          console.warn("Error formatting time:", e);
        }
      }
      
      // Format date for grouping
      const dateKey = messageDate.toDateString();
      const formattedDate = formatMessageDate(messageDate);
      
      const messageObj = {
        id: doc.id,
        type: messageType,
        text: m.text || "",
        time: timeStr,
        timestamp: messageDate,
        dateKey: dateKey,
        formattedDate: formattedDate,
        senderId: m.senderId,
        rawDate: messageDate,
        readBy: m.readBy || [],
        // FIX: Use the calculated otherUserIdForChat instead of undefined otherUserId
        isRead: isPersonalChat ? (m.readBy || []).includes(otherUserIdForChat) : false,
        attachments: m.attachments || [] 
      };
      
      // Group by date
      if (!messagesByDate.has(dateKey)) {
        messagesByDate.set(dateKey, []);
      }
      messagesByDate.get(dateKey).push(messageObj);
    });
    
    // Flatten messages with date separators
    currentMessages = [];
    const sortedDates = Array.from(messagesByDate.keys()).sort((a, b) => {
      return new Date(a) - new Date(b);
    });
    
    sortedDates.forEach(dateKey => {
      // Add date separator
      const firstMessage = messagesByDate.get(dateKey)[0];
      currentMessages.push({
        id: `date-${dateKey}`,
        type: 'date-separator',
        date: firstMessage.formattedDate,
        dateKey: dateKey
      });
      
      // Add messages for this date
      currentMessages.push(...messagesByDate.get(dateKey));
    });
    
    console.log("All messages loaded with attachments:", currentMessages.length);
    renderMessages();
    
  }, (error) => {
    console.error("Error in messages listener:", error);
    showToast("Error loading messages");
  });
}

// ==================== DATE FORMATTING FUNCTIONS ====================
function formatMessageDate(date) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const messageDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  
  if (messageDate.getTime() === today.getTime()) {
    return "Today";
  } else if (messageDate.getTime() === yesterday.getTime()) {
    return "Yesterday";
  } else if (now.getTime() - date.getTime() < 7 * 24 * 60 * 60 * 1000) {
    // Within the last week
    return date.toLocaleDateString('en-US', { weekday: 'long' });
  } else {
    // Older than a week
    return date.toLocaleDateString('en-US', { 
      day: 'numeric',
      month: 'long',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
  }
}

// Helper function to format time with AM/PM
function formatTime(date) {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
}

// ==================== MESSAGE FUNCTIONS ====================
async function sendMessage() {
  console.log("=== sendMessage() STARTED ===");
  
  const input = document.getElementById("messageInput");
  const text = input.value.trim();

    if (selectedFiles.length > 0) {
      await sendFilesAsMessage(selectedFiles);
      return;
    }
  
  console.log("Text to send:", text);
  console.log("Current chat ID:", state.currentChatId);
  console.log("Current user:", currentUser);
  console.log("Current user ID:", currentUser?.id);

  if (!currentUser || !currentUser.id) {
    console.log("ERROR: User not authenticated");
    showToast("Please log in again");
    return;
  }

  const chatExists = await verifyChatExists(state.currentChatId);
  if (!chatExists) {
    showToast("Chat not found or you're not a participant");
    state.currentChatId = null;
    return;
  }
  
  if (!text) {
    console.log("ERROR: No text to send");
    showToast("Please type a message");
    return;
  }
  
  if (!state.currentChatId) {
    console.log("ERROR: No chat selected");
    showToast("Please select a conversation first");
    return;
  }
  
  if (!currentUser || !currentUser.id) {
    console.log("ERROR: User not authenticated");
    showToast("Please log in again");
    return;
  }

  try {
    console.log("Fetching chat document...");
    const chatRef = doc(db, "chats", state.currentChatId);
    const chatSnap = await getDoc(chatRef);
    
    console.log("Chat exists:", chatSnap.exists());
    
    if (!chatSnap.exists()) {
      // If chat doesn't exist and it's a group, this is an error
      if (state.currentChatId.startsWith('group_')) {
        showToast("Group chat not found. Please refresh.");
        return;
      }
      
      // Handle personal chat creation (existing code)
      console.log("ERROR: Chat document does not exist");
      showToast("Chat not found. Creating one...");
      
      const otherUserId = getOtherUserIdFromChat();
      console.log("Other user ID:", otherUserId);
      
      if (!otherUserId) {
        showToast("Cannot create chat: Invalid user");
        return;
      }
      
      const otherUserData = await fetchUserById(otherUserId);
      console.log("Other user data:", otherUserData);
      
      if (!otherUserData) {
        showToast("Cannot create chat: User not found");
        return;
      }
      
      await setDoc(chatRef, {
        chatId: state.currentChatId,
        chatType: "direct",
        chatName: otherUserData.name,
        participants: [currentUser.id, otherUserId],
        schoolId: currentUser.schoolName,
        createdBy: currentUser.id,
        createdAt: serverTimestamp(),
        isArchived: false,
        lastMessage: text,
        lastMessageAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      console.log("Chat document created successfully");
      chatCache.set(state.currentChatId, { 
        chatId: state.currentChatId, 
        chatName: otherUserData.name 
      });
    } else {
      console.log("Chat data:", chatSnap.data());
      chatCache.set(state.currentChatId, chatSnap.data());
    }

    const chat = chatCache.get(state.currentChatId);
    console.log("Chat participants:", chat?.participants);
    
    if (!chat || !chat.participants) {
      console.log("ERROR: Chat data is invalid");
      showToast("Chat data error");
      return;
    }

    // For groups, all participants except sender are receivers
    const receiverIds = chat.participants.filter(id => id !== currentUser.id);
    console.log("Receiver IDs:", receiverIds);

    const messageData = {
      chatId: state.currentChatId,
      text: text,
      senderId: currentUser.id,
      senderRole: currentUser.role,
      receiverIds: receiverIds,
      schoolId: currentUser.schoolName,
      attachments: [],
      readBy: [currentUser.id],
      isDeleted: false,
      createdAt: serverTimestamp(),
      timestamp: new Date().toISOString(),
      messageType: text ? 'text' : 'attachment'
    };

    console.log("Saving message data:", messageData);

    // Save the message
    const messagesRef = collection(db, "chats", state.currentChatId, "messages");
    const messageRef = await addDoc(messagesRef, messageData);
    
    console.log("Message saved with ID:", messageRef.id);

    // Update chat document with last message
    await updateDoc(chatRef, {
      lastMessage: text,
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    console.log("Chat document updated");

    // Update the conversation's last message in the UI
    updateConversationLastMessage(state.currentChatId, text);

    // Clear input
    input.value = "";
    autoResizeTextarea(input);
    
    console.log("=== sendMessage() COMPLETED SUCCESSFULLY ===");
    showToast("Message sent!");
    
  } catch (error) {
    console.error("=== sendMessage() ERROR ===");
    console.error("Error details:", error);
    console.error("Error message:", error.message);
    console.error("Error code:", error.code);
    
    // Check for specific Firestore errors
    if (error.code === 'permission-denied') {
      showToast("You don't have permission to send messages in this chat");
    } else if (error.code === 'not-found') {
      showToast("Chat not found. Please select a valid chat.");
      // Clear the current chat ID to prevent further errors
      state.currentChatId = null;
    } else if (error.code === 'unavailable') {
      showToast("Network error. Please check your connection.");
    } else {
      showToast(`Failed to send message: ${error.message}`);
    }
  }
}

// Add this helper function
function updateConversationLastMessage(chatId, message) {
  const conversation = conversations.find(c => c.id === chatId);
  if (conversation) {
    conversation.lastMessage = message;
    conversation.time = formatTime(new Date());
    renderConversations();
  }
}

async function verifyChatExists(chatId) {
  try {
    // Validate inputs
    if (!chatId || typeof chatId !== 'string' || chatId.trim() === '') {
      console.error('Invalid chatId:', chatId);
      return false;
    }
    
    if (!currentUser || !currentUser.id) {
      console.error('Current user not authenticated');
      return false;
    }
    
    const chatRef = doc(db, "chats", chatId);
    const chatSnap = await getDoc(chatRef);
    
    if (!chatSnap.exists()) {
      console.error(`Chat ${chatId} does not exist in Firestore`);
      return false;
    }
    
    const chatData = chatSnap.data();
    
    // Verify current user is a participant
    if (!chatData.participants || !Array.isArray(chatData.participants)) {
      console.error(`Chat ${chatId} has no participants array`);
      return false;
    }
    
    if (!chatData.participants.includes(currentUser.id)) {
      console.error(`User ${currentUser.id} is not a participant in chat ${chatId}`);
      return false;
    }
    
    // Update cache
    chatCache.set(chatId, chatData);
    return true;
    
  } catch (error) {
    console.error("Error verifying chat:", error);
    return false;
  }
}

// ==================== ATTACHMENT HANDLING ====================
let selectedFiles = [];

async function handleFileSelect(event) {
  const files = Array.from(event.target.files);
  if (files.length === 0) return;

  // Store files for sending
  selectedFiles = files;
  
  try {
    // Show preview or send immediately
    if (files.length === 1 && files[0].type.startsWith('image/')) {
      await previewImageFile(files[0]);
    } else {
      await sendFilesAsMessage(files);
    }
  } catch (error) {
    console.error("Error handling files:", error);
    selectedFiles = []; // Clear on error
  } finally {
    // Always clear the input
    event.target.value = '';
  }
}

window.handleFileSelect = handleFileSelect;
window.sendFilesAsMessage = sendFilesAsMessage;

async function previewImageFile(file) {
  // Create preview modal for images
  const reader = new FileReader();
  
  reader.onload = function(e) {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay image-preview active';
    modal.innerHTML = `
      <div class="modal" style="max-width: 600px; background: transparent; box-shadow: none;">
        <button class="modal-close" id="previewCloseBtn">×</button>
        <div class="image-preview-content">
          <img src="${e.target.result}" alt="Preview" style="max-width: 100%; max-height: 80vh;">
        </div>
        <div class="preview-actions" style="margin-top: 20px; text-align: center;">
          <button class="btn-secondary" id="previewCancelBtn">Cancel</button>
          <button class="btn-primary" id="previewSendBtn">Send</button>
        </div>
      </div>
    `;
    
    document.body.appendChild(modal);
    
    // Add event listeners
    document.getElementById('previewCloseBtn').onclick = function() {
      modal.remove();
    };
    
    document.getElementById('previewCancelBtn').onclick = function() {
      modal.remove();
    };
    
    document.getElementById('previewSendBtn').onclick = async function() {
      await sendFilesAsMessage(selectedFiles);
      modal.remove();
    };
  };
  
  reader.readAsDataURL(file);
}

async function sendFilesAsMessage(files) {
  if (!state.currentChatId) {
    showToast("Please select a conversation first");
    return;
  }

  if (!files || files.length === 0) {
    showToast("No files selected");
    return;
  }

  // Show loading state
  const sendBtn = document.querySelector('.send-btn');
  const originalText = sendBtn?.textContent;
  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.innerHTML = '<span>⏳</span>';
  }

  try {
    const attachments = [];
    
    // Upload each file
    for (const file of files) {
      showToast(`Uploading ${file.name}...`);
      
      // Upload to Firebase Storage
      const attachmentData = await uploadFile(file, state.currentChatId);
      attachments.push(attachmentData);
    }

    // Create message with attachments
    const messageData = {
      chatId: state.currentChatId,
      text: "", // Empty text for attachment-only messages
      senderId: currentUser.id,
      senderRole: currentUser.role,
      receiverIds: [],
      schoolId: currentUser.schoolName,
      attachments: attachments,
      readBy: [currentUser.id],
      isDeleted: false,
      createdAt: serverTimestamp(),
      timestamp: new Date().toISOString(),
      messageType: 'attachment'
    };

    // Update receiverIds based on chat type
    const chat = chatCache.get(state.currentChatId);
    if (chat && chat.participants) {
      messageData.receiverIds = chat.participants.filter(id => id !== currentUser.id);
    }

    // Save message to Firestore
    const messagesRef = collection(db, "chats", state.currentChatId, "messages");
    await addDoc(messagesRef, messageData);

    // Update chat document with last message info
    const chatRef = doc(db, "chats", state.currentChatId);
    const lastMessageText = attachments.length === 1 
      ? `📎 ${attachments[0].fileName}`
      : `📎 ${attachments.length} files`;
    
    await updateDoc(chatRef, {
      lastMessage: lastMessageText,
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // Update UI
    updateConversationLastMessage(state.currentChatId, lastMessageText);
    
    showToast(files.length === 1 ? "File sent!" : `${files.length} files sent!`);

  } catch (error) {
    console.error("Error sending files:", error);
    showToast(`Failed to send files: ${error.message}`);
  } finally {
    // Reset button
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.innerHTML = '<span>➤</span>';
    }
    
    // Clear selected files
    selectedFiles = [];
  }
}


// Update the existing handleFileSelect function reference


// ==================== UI RENDERING FUNCTIONS ====================
function renderConversations() {
  const container = document.getElementById('conversations');
  if (!container) return;

  const filtered = conversations.filter(conv => {
    switch (state.currentFilter) {
      case 'all': return true;
      case 'unread': return conv.unread > 0;
      case 'personal': return conv.type === 'personal';
      case 'group': return conv.type === 'group';
      default: return conv.type === state.currentFilter;
    }
  });

  container.innerHTML = filtered.map(conv => {
    const isGroup = conv.type === 'group';
    const groupIndicator = isGroup ? '<span class="group-admin-badge">Group</span>' : '';
    const safeId = conv.id.replace(/'/g, "\\'");
    
    return `
      <div class="conversation-item" 
           data-chat-id="${safeId}"
           data-type="${conv.type}"
           data-role="${conv.role}">
        <div class="avatar ${isGroup ? 'gradient-2' : conv.gradient}">
          <div class="avatar-initials">${isGroup ? '👥' : conv.initials}</div>
          ${conv.online && !isGroup ? '<div class="online-indicator"></div>' : ''}
        </div>
        <div class="conversation-content">
          <div class="conversation-top">
            <div class="conversation-name">${conv.name} ${groupIndicator}</div>
            <div class="conversation-time">${conv.time}</div>
          </div>
          <div class="conversation-preview">
            ${isGroup ? '👥 ' : ''}${conv.lastMessage || 'No messages yet'}
          </div>
        </div>
        ${conv.unread > 0 ? `<div class="unread-badge">${conv.unread}</div>` : ''}
      </div>
    `;
  }).join('');
}

function renderMessages() {
  const container = document.getElementById('messagesContainer');
  if (!container) {
    console.error("messagesContainer not found!");
    return;
  }

  console.log("Rendering", currentMessages.length, "messages including date separators");
  
  if (currentMessages.length === 0) {
    container.innerHTML = `
      <div class="no-messages">
        <div class="no-messages-icon">💬</div>
        <div class="no-messages-text">No messages yet. Start the conversation!</div>
      </div>
    `;
    return;
  }

  container.innerHTML = currentMessages.map(msg => {
    if (msg.type === 'date-separator') {
      // Render date separator
      return `
        <div class="date-separator" data-date="${msg.dateKey}">
          <div class="date-separator-line"></div>
          <div class="date-separator-text">${msg.date}</div>
          <div class="date-separator-line"></div>
        </div>
      `;
    }
    
    const isReceived = msg.type === 'received';
    let avatarHtml = '';
    let senderNameHtml = '';
    
    // For group chats and received messages, show sender info
    const isGroupChat = state.currentChatId?.startsWith('group_');
    
    if (isReceived || isGroupChat) {
      // Try to get sender info from conversations or user cache
      let senderName = "Unknown";
      
      if (msg.senderId === currentUser.id) {
        senderName = "You";
      } else {
        const sender = conversations.find(c => c.id === msg.senderId);
        if (sender) {
          senderName = sender.name;
        } else {
          // Try to fetch from userCache
          const userData = userCache.get(msg.senderId);
          if (userData) {
            senderName = userData.name;
          }
        }
      }
      
      // Show sender name in group chats
      if (isGroupChat) {
        senderNameHtml = `<div class="message-sender">${senderName}</div>`;
      }
      
      // Show avatar for received messages in group chats
      if (isReceived || isGroupChat) {
        const sender = conversations.find(c => c.id === msg.senderId);
        const initials = sender ? sender.initials : '??';
        
        avatarHtml = `
          <div class="message-avatar avatar gradient-1">
            <div class="avatar-initials" style="font-size: 14px;">${initials}</div>
          </div>
        `;
      }
    }

    // Add timestamp with hover tooltip
    const fullDateTime = msg.rawDate ? msg.rawDate.toLocaleString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }) : msg.time;

    const hasAttachments = msg.attachments && Array.isArray(msg.attachments) && msg.attachments.length > 0;
    
    // Calculate status icon for sent messages
    const statusIcon = !isReceived && msg.readBy?.length > 1 ? '✓✓' : '✓';
    const statusHtml = !isReceived ? `<span class="message-status">${statusIcon}</span>` : '';
    
    return `
      <div class="message ${msg.type}" data-message-id="${msg.id}">
        ${avatarHtml}
        <div class="message-content-wrapper">
          ${senderNameHtml}
          <div class="message-bubble">
            ${msg.text ? `<div class="message-text">${msg.text}</div>` : ''}
            
            ${hasAttachments ? `
              <div class="message-attachments">
                ${msg.attachments.map(attachment => {
                  // Make sure attachment has required properties
                  const fileType = attachment.fileType || 'application/octet-stream';
                  const fileName = attachment.fileName || 'file';
                  const fileSize = attachment.fileSize || 0;
                  const downloadURL = attachment.downloadURL || '#';
                  
                  const fileIcon = getFileIcon(fileType);
                  const formattedSize = formatFileSize(fileSize);
                  
                  if (fileType.startsWith('image/')) {
                    return `
                      <div class="attachment-item image-attachment">
                        <img src="${downloadURL}" 
                            alt="${fileName}"
                            onclick="previewAttachment('${downloadURL}')"
                            class="attachment-preview">
                        <div class="attachment-info">
                          <div class="attachment-name">${fileName}</div>
                          <div class="attachment-size">${formattedSize}</div>
                        </div>
                      </div>
                    `;
                  } else {
                    return `
                      <div class="attachment-item file-attachment">
                        <div class="attachment-icon">${fileIcon}</div>
                        <div class="attachment-info">
                          <div class="attachment-name">
                            <a href="${downloadURL}" target="_blank" onclick="event.stopPropagation();">
                              ${fileName}
                            </a>
                          </div>
                          <div class="attachment-size">${formattedSize}</div>
                        </div>
                        <a href="${downloadURL}" 
                          download="${fileName}"
                          class="attachment-download"
                          onclick="event.stopPropagation();">
                          ⬇️
                        </a>
                      </div>
                    `;
                  }
                }).join('')}
              </div>
            ` : ''}
          </div>
          <div class="message-meta">
            <span class="message-time">${msg.time}</span>
            ${statusHtml}
          </div> 
        </div>
      </div>
    `;
  }).join('');

  setTimeout(() => {
    container.scrollTop = container.scrollHeight;
  }, 100);
}

// Helper functions for attachments
function previewAttachment(url) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay image-preview active';
  modal.innerHTML = `
    <button class="modal-close" onclick="this.parentElement.remove()">×</button>
    <div class="image-preview-content">
      <img src="${url}" alt="Preview" style="max-width: 100%; max-height: 90vh;">
    </div>
  `;
  document.body.appendChild(modal);
}

function getFileIcon(fileType) {
  if (fileType.startsWith('image/')) return '🖼️';
  if (fileType.startsWith('video/')) return '🎥';
  if (fileType.startsWith('audio/')) return '🎵';
  if (fileType.includes('pdf')) return '📄';
  if (fileType.includes('word') || fileType.includes('document')) return '📝';
  if (fileType.includes('excel') || fileType.includes('spreadsheet')) return '📊';
  if (fileType.includes('zip') || fileType.includes('compressed')) return '📦';
  return '📎';
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}



// ==================== UI INTERACTION FUNCTIONS ====================
function selectConversation(chatId) {
  try {
    console.log("selectConversation called with:", chatId);
    
    if (!chatId) {
      console.error("No chatId provided");
      return;
    }
    
    if (state.currentChatUnsubscribe) {
      state.currentChatUnsubscribe();
    }

    // Check if it's a group chat (starts with 'group_')
    if (chatId.startsWith('group_')) {
      // Open group chat
      if (typeof openGroupChat === 'function') {
        openGroupChat(chatId);
      } else {
        console.error("openGroupChat function not found");
        showToast("Error opening group chat");
        return;
      }
    } else {
      // Open personal chat
      openOrCreateChat(String(chatId));
    }
    
    // Update UI - mark as active
    document.querySelectorAll('.conversation-item').forEach(item => {
      item.classList.remove('active');
    });
    
    const clickedItem = document.querySelector(`[onclick*="selectConversation('${chatId}')"]`);
    if (clickedItem) {
      clickedItem.classList.add('active');
    }
  } catch (error) {
    console.error("Error in selectConversation:", error);
    showToast("Error selecting conversation");
  }
}

async function openGroupChat(groupId) {
  console.log("openGroupChat called with groupId:", groupId);
  
  state.currentChatId = groupId;

  try {
    const chatRef = doc(db, "chats", groupId);
    const chatSnap = await getDoc(chatRef);

    if (chatSnap.exists()) {
      const chatData = chatSnap.data();
      chatCache.set(groupId, chatData);
      
      // Ensure the group exists in conversations
      const exists = conversations.find(c => c.id === groupId);
      if (!exists) {
        const groupConv = createConversationObject(chatData, true);
        conversations.push(groupConv);
        renderConversations();
      }
      
      loadMessages(groupId);
      updateGroupHeader(groupId);
    } else {
      console.error("Group chat not found:", groupId);
      showToast("Group chat not found");
      
      // Remove from conversations if it doesn't exist
      conversations = conversations.filter(c => c.id !== groupId);
      renderConversations();
    }
  } catch (error) {
    console.error("Error opening group chat:", error);
    showToast("Error loading group chat");
  }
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

function getOtherUserIdFromChat() {
  if (!state.currentChatId) return null;
  
  // If it's a group chat, return null (no single "other user")
  if (state.currentChatId.startsWith('group_')) {
    return null;
  }
  
  const [id1, id2] = state.currentChatId.split("_");
  return id1 === currentUser.id ? id2 : id1;
}

function searchConversations(query) {
  const searchTerm = query.toLowerCase();
  document.querySelectorAll('.conversation-item').forEach(item => {
    const name = item.querySelector('.conversation-name').textContent.toLowerCase();
    const preview = item.querySelector('.conversation-preview').textContent.toLowerCase();
    item.style.display = name.includes(searchTerm) || preview.includes(searchTerm) ? 'flex' : 'none';
  });
}

// ==================== UTILITY FUNCTIONS ====================
function handleInputKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
}

function autoResizeTextarea(textarea) {
  if (!textarea) return;
  textarea.style.height = 'auto';
  textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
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


// ==================== EMOJI FUNCTIONS ====================
function toggleEmojiPicker() {
  const picker = document.getElementById('emojiPicker');
  if (picker) picker.classList.toggle('active');
}

function populateEmojiPicker(category = 'smileys') {
  const grid = document.getElementById('emojiGrid');
  if (!grid) return;
  
  const emojis = CONFIG.EMOJI_CATEGORIES[category] || CONFIG.EMOJI_CATEGORIES.smileys;
  grid.innerHTML = emojis.map(emoji => 
    `<div class="emoji-item" onclick="insertEmoji('${emoji}')">${emoji}</div>`
  ).join('');
}

function insertEmoji(emoji) {
  const input = document.getElementById('messageInput');
  if (!input) return;
  
  const cursorPos = input.selectionStart;
  input.value = input.value.substring(0, cursorPos) + emoji + input.value.substring(cursorPos);
  input.focus();
  input.setSelectionRange(cursorPos + emoji.length, cursorPos + emoji.length);
  autoResizeTextarea(input);
}

function selectEmojiCategory(category, event) {
  document.querySelectorAll('.emoji-category').forEach(btn => btn.classList.remove('active'));
  
  if (event?.currentTarget) {
    event.currentTarget.classList.add('active');
  }
  
  populateEmojiPicker(category);
}

function filterEmojis(query) {
  const grid = document.getElementById('emojiGrid');
  if (!grid) return;
  
  if (!query) {
    populateEmojiPicker('smileys');
    return;
  }
  
  grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 20px; color: var(--text-secondary);">Search functionality would be implemented here</div>';
}

// ==================== MEDIA & VOICE FUNCTIONS ====================

function startVoiceRecording() {
  state.isRecording = true;
  state.recordingStartTime = Date.now();
  
  const normalInput = document.getElementById('normalInput');
  const recordingUI = document.getElementById('recordingUI');
  
  if (normalInput) normalInput.classList.add('hidden');
  if (recordingUI) recordingUI.classList.remove('hidden');
  
  updateRecordingTime();
  state.recordingInterval = setInterval(updateRecordingTime, 1000);
  
  showToast('Recording... Tap send when done');
}

function updateRecordingTime() {
  if (!state.isRecording) return;
  
  const elapsed = Math.floor((Date.now() - state.recordingStartTime) / 1000);
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  const recordingTime = document.getElementById('recordingTime');
  
  if (recordingTime) {
    recordingTime.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }
}

function cancelRecording() {
  state.isRecording = false;
  clearInterval(state.recordingInterval);
  
  const normalInput = document.getElementById('normalInput');
  const recordingUI = document.getElementById('recordingUI');
  
  if (normalInput) normalInput.classList.remove('hidden');
  if (recordingUI) recordingUI.classList.add('hidden');
}

function sendVoiceMessage() {
  const duration = Math.floor((Date.now() - state.recordingStartTime) / 1000);
  showToast(`Voice message recorded (${duration}s)`);
  cancelRecording();
}

// ==================== CONTEXT MENU FUNCTIONS ====================
function showContextMenu(event, messageId) {
  event.preventDefault();
  state.selectedMessageId = messageId;
  
  const menu = document.getElementById('contextMenu');
  if (!menu) return;
  
  menu.classList.add('active');
  const x = Math.min(event.pageX, window.innerWidth - 200);
  const y = Math.min(event.pageY, window.innerHeight - 300);
  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
}

function hideContextMenu() {
  const menu = document.getElementById('contextMenu');
  if (menu) menu.classList.remove('active');
}

function replyToMessage() {
  const message = currentMessages.find(m => m.id === state.selectedMessageId);
  if (message?.text) {
    state.replyingTo = {
      author: message.type === 'received' ? 'Other User' : 'You',
      text: message.text
    };
    
    const preview = document.getElementById('replyPreview');
    if (preview) {
      preview.classList.remove('hidden');
      document.getElementById('replyAuthor').textContent = state.replyingTo.author;
      document.getElementById('replyText').textContent = state.replyingTo.text;
      document.getElementById('messageInput').focus();
    }
  }
  hideContextMenu();
}

function closeReply() {
  state.replyingTo = null;
  const preview = document.getElementById('replyPreview');
  if (preview) preview.classList.add('hidden');
}

function copyMessage() {
  const message = currentMessages.find(m => m.id === state.selectedMessageId);
  if (message?.text) {
    navigator.clipboard.writeText(message.text).then(() => {
      showToast('Message copied to clipboard');
    });
  }
  hideContextMenu();
}

function forwardMessage() { showToast('Forward message functionality'); }
function reactToMessage() { showToast('React to message functionality'); hideContextMenu(); }
function starMessage() { showToast('Message starred'); hideContextMenu(); }

function deleteMessage() {
  if (confirm('Are you sure you want to delete this message?')) {
    showToast('Message deleted');
  }
  hideContextMenu();
}

// ==================== PROFILE & MODAL FUNCTIONS ====================
function toggleProfileModal() {
  const modal = document.getElementById('profileModal');
  if (!modal) return;
  
  modal.classList.toggle('active');
  if (modal.classList.contains('active')) {
    updateProfileModal();
  }
}

function updateProfileModal() {
  if (!currentUser) return;
  
  const elements = {
    profileName: document.getElementById('profileName'),
    profileInitials: document.getElementById('profileInitials'),
    profileEmail: document.getElementById('profileEmail'),
    profileRole: document.getElementById('profileRole'),
    profileRoleDetail: document.getElementById('profileRoleDetail'),
    profileSchool: document.getElementById('profileSchool'),
    profileClassSection: document.getElementById('profileClassSection'),
    profileClass: document.getElementById('profileClass')
  };

  if (elements.profileName) elements.profileName.textContent = currentUser.name || 'User';
  
  const initials = currentUser.name ? 
    currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase() : 'US';
  if (elements.profileInitials) elements.profileInitials.textContent = initials;
  
  if (elements.profileEmail) elements.profileEmail.textContent = currentUser.email || 'Not available';
  
  if (elements.profileRole) elements.profileRole.textContent = currentUser.role || 'User';
  if (elements.profileRoleDetail) elements.profileRoleDetail.textContent = currentUser.role || 'User';
  
  if (elements.profileSchool) elements.profileSchool.textContent = currentUser.schoolName || 'Not specified';
  
  if (elements.profileClassSection && elements.profileClass) {
    if (currentUser.className?.length > 0) {
      elements.profileClassSection.style.display = 'block';
      elements.profileClass.textContent = Array.isArray(currentUser.className) ? 
        currentUser.className.join(', ') : currentUser.className;
    } else {
      elements.profileClassSection.style.display = 'none';
    }
  }
}

function openSettings() {
  const modal = document.getElementById('settingsModal');
  if (modal) modal.classList.add('active');
}

function closeSettings() {
  const modal = document.getElementById('settingsModal');
  if (modal) modal.classList.remove('active');
}

function closeModalOnOverlay(event, modalId) {
  if (event.target.id === modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  }
}

function previewImage(src) {
  const previewImage = document.getElementById('previewImage');
  const modal = document.getElementById('imagePreviewModal');
  
  if (previewImage && modal) {
    previewImage.src = src;
    modal.classList.add('active');
  }
}

function closeImagePreview() {
  const modal = document.getElementById('imagePreviewModal');
  if (modal) modal.classList.remove('active');
}

function toggleSetting(setting) {
  if (state.settings[setting] !== undefined) {
    state.settings[setting] = !state.settings[setting];
    showToast(`${setting} ${state.settings[setting] ? 'enabled' : 'disabled'}`);
  }
}

// ==================== MISCELLANEOUS UI FUNCTIONS ====================
function filterChats(filter, fromEvent = false) {
  state.currentFilter = filter;
  
  document.querySelectorAll('.chat-tab').forEach(tab => {
    tab.classList.remove('active');
  });
  
  if (fromEvent && event?.currentTarget) {
    event.currentTarget.classList.add('active');
  } else {
    // Find the tab with the matching filter and activate it
    const tab = document.querySelector(`.chat-tab[onclick*="filterChats('${filter}')"]`);
    if (tab) tab.classList.add('active');
  }
  
  renderConversations();
}

function startNewChat() { showToast('New chat functionality would open a contact selector'); }
function searchInChat() { showToast('Search in chat functionality'); }
function makeVoiceCall() { showToast('Voice call functionality'); }
function makeVideoCall() { showToast('Video call functionality'); }
function openChatMenu() { showToast('Chat menu functionality'); }

function closeMobileChat() {
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.classList.add('mobile-open');
}

// ==================== EVENT LISTENERS ====================
function setupEventListeners() {
  document.addEventListener('click', (event) => {
    const picker = document.getElementById('emojiPicker');
    const emojiBtn = event.target.closest('[onclick*="toggleEmojiPicker"]');
    
    if (picker?.classList.contains('active') && 
        !picker.contains(event.target) && !emojiBtn) {
      picker.classList.remove('active');
    }
  });

  document.addEventListener('click', (event) => {
    const menu = document.getElementById('contextMenu');
    if (menu?.classList.contains('active') && !menu.contains(event.target)) {
      hideContextMenu();
    }
  });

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
  console.log("Initializing chat app...");
  
  // Show loading state
  const currentChatName = document.getElementById('currentChatName');
  if (currentChatName) {
    currentChatName.textContent = "Loading...";
  }
  
  // Set user name from localStorage if available
  const userName = localStorage.getItem('userName');
  if (userName && currentChatName) {
    currentChatName.textContent = userName;
  }
  
  // Initialize UI
  renderConversations();
  renderMessages();
  populateEmojiPicker('smileys');
  
  // Setup event listeners with delegation
  setupEventListeners();
  setupEventDelegation();
  setupTouchEvents();
  
  console.log("Chat app initialized");
}

// ==================== EXPORT FUNCTIONS ====================
const exposedFunctions = {
  // Input and message functions
  handleInputKeydown, autoResizeTextarea, searchConversations, selectConversation, sendMessage,
  
  // Emoji functions
  toggleEmojiPicker, populateEmojiPicker, selectEmojiCategory, filterEmojis, insertEmoji,
  
  // Chat filter functions
  filterChats, startNewChat,

  // Attachment functions
  handleFileSelect, previewAttachment, sendFilesAsMessage,

  // Group functions
  openGroupCreateModal, createGroupFromModal, closeGroupCreateModal, 
  toggleParticipantSelection, searchGroupParticipants, openGroupChat,
  
  // File and voice functions
  startVoiceRecording, cancelRecording, sendVoiceMessage, 
  
  // Context menu functions
  showContextMenu, hideContextMenu, replyToMessage, closeReply, forwardMessage,
  copyMessage, reactToMessage, starMessage, deleteMessage,
  
  // Modal functions
  toggleProfileModal, openSettings, closeSettings, closeModalOnOverlay,
  previewImage, closeImagePreview,
  
  // Settings functions
  toggleSetting, logout,
  
  // Other UI functions
  searchInChat, makeVoiceCall, makeVideoCall, openChatMenu, closeMobileChat
};

Object.assign(window, exposedFunctions);

// Initialize the app
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}