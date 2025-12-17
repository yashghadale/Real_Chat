import { db, auth } from "./firebase-auth.js";

import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  addDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

let currentUser = null;  
let currentUserDocId = null; 

let state = {
            currentChatId: null,
            selectedMessageId: null,
            replyingTo: null,
            isRecording: false,
            recordingStartTime: null,
            recordingInterval: null,
            currentFilter: 'all',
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

 

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  // Fetch user from users collection using email
  const q = query(
    collection(db, "users"),
    where("email", "==", user.email)
  );

  const snap = await getDocs(q);

  if (snap.empty) {
    alert("User not found in Firestore users collection");
    return;
  }

  const docSnap = snap.docs[0];
  currentUser = docSnap.data();      
  currentUserDocId = docSnap.id;     

  loadVisibleUsers();    
  loadUserChats();       
});

function generateChatId(id1, id2) {
  return [id1, id2].sort().join("_");
}


async function loadVisibleUsers() {
  let q;

  if (currentUser.role === "teacher") {
    q = query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("role", "in", ["student", "parent"])
    );
  }

  else if (currentUser.role === "student") {
    q = query(
      collection(db, "users"),
      where("schoolName", "==", currentUser.schoolName),
      where("role", "in", ["teacher", "student"])
    );
  }

  else if (currentUser.role === "parent") {
    q = query(
      collection(db, "users"),
      where("id", "in", currentUser.childrenIds || [])
    );
  }

  else {
    return;
  }

  const snap = await getDocs(q);

  conversations = snap.docs
    .filter(d => d.data().id !== currentUser.id)
    .map(d => {
      const u = d.data();
      return {
        id: u.id,                
        name: u.name,
        initials: u.name.split(" ").map(x => x[0]).join(""),
        gradient: "gradient-1",
        lastMessage: "",
        time: "",
        unread: 0,
        online: true,
        type: "personal"
      };
    });

  renderConversations();
}

async function openOrCreateChat(otherUserId) {
  const chatId = generateChatId(currentUser.id, otherUserId);
  state.currentChatId = chatId;

  const chatRef = doc(db, "chats", chatId);
  const chatSnap = await getDoc(chatRef);

  if (!chatSnap.exists()) {
    await setDoc(chatRef, {
      chatId,
      chatType: "direct",
      chatName: "",
      participants: [currentUser.id, otherUserId],
      schoolId: currentUser.schoolName,
      createdBy: currentUser.id,
      createdAt: serverTimestamp(),
      isArchived: false,
      lastMessage: "",
      lastMessageAt: serverTimestamp()
    });
  }

  loadMessages(chatId);
  updateChatHeader();
}

function loadMessages(chatId) {
  const msgRef = collection(db, "chats", chatId, "messages");

  const q = query(msgRef, orderBy("createdAt"));

  onSnapshot(q, snap => {
    currentMessages = [];

    snap.forEach(doc => {
      const m = doc.data();
      currentMessages.push({
        id: doc.id,
        type: m.senderId === currentUser.id ? "sent" : "received",
        text: m.text,
        time: m.createdAt?.toDate().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit"
        })
      });
    });

    renderMessages();
  });
}





        const emojiCategories = {
            smileys: ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎', '🤓', '🧐'],
            gestures: ['👋', '🤚', '🖐', '✋', '🖖', '👌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🦾', '🦿', '🦵', '🦶'],
            hearts: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟'],
            celebrations: ['🎉', '🎊', '🎈', '🎁', '🎀', '🎂', '🍰', '🧁', '🎃', '🎄', '🎆', '🎇', '🧨', '✨', '🎋', '🎍', '🎎', '🎏', '🎐', '🎑', '🧧', '🏮', '🎗️', '🎟️', '🎫', '🏆', '🥇', '🥈', '🥉'],
            objects: ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓', '🏸', '🏒', '🏑', '🥍', '🏏', '⛳', '🪁', '🏹', '🎣', '🤿', '🥊', '🥋', '🎽', '🛹', '🛼', '⛸️', '🥌', '🎿', '⛷️', '🏂']
        };

        function init() {
            renderConversations();
            renderMessages();
            populateEmojiPicker('smileys');
            setupEventListeners();
            updateChatHeader();
        }

        function renderConversations() {
            const container = document.getElementById('conversations');
            const filtered = conversations.filter(conv => {
                if (state.currentFilter === 'all') return true;
                if (state.currentFilter === 'unread') return conv.unread > 0;
                return conv.type === state.currentFilter;
            });

            container.innerHTML = filtered.map((conv, index) => `
                <div class="conversation-item ${conv.id === state.currentChatId ? 'active' : ''}" 
                     onclick="selectConversation(${conv.id})"
                     data-type="${conv.type}">
                    <div class="avatar ${conv.gradient}">
                        <div class="avatar-initials">${conv.initials}</div>
                        ${conv.online ? '<div class="online-indicator"></div>' : ''}
                    </div>
                    <div class="conversation-content">
                        <div class="conversation-top">
                            <div class="conversation-name">${conv.name}</div>
                            <div class="conversation-time">${conv.time}</div>
                        </div>
                        <div class="conversation-preview">
                            ${conv.lastMessage}
                        </div>
                    </div>
                    ${conv.unread > 0 ? `<div class="unread-badge">${conv.unread}</div>` : ''}
                </div>
            `).join('');
        }

        function selectConversation(id) {
            openOrCreateChat(id);

            document.querySelectorAll('.conversation-item')
                .forEach(item => item.classList.remove('active'));

            updateChatHeader();
        }


        function updateChatHeader() {
            const conv = conversations.find(c => c.id === state.currentChatId);
            if (conv) {
                document.getElementById('currentChatName').textContent = conv.name;
                const avatarEl = document.getElementById('currentChatAvatar');
                avatarEl.className = `avatar ${conv.gradient}`;
                avatarEl.innerHTML = `
                    <div class="avatar-initials">${conv.initials}</div>
                    ${conv.online ? '<div class="online-indicator"></div>' : ''}
                `;
            }
        }

        function searchConversations(query) {
            const items = document.querySelectorAll('.conversation-item');
            items.forEach(item => {
                const name = item.querySelector('.conversation-name').textContent.toLowerCase();
                const preview = item.querySelector('.conversation-preview').textContent.toLowerCase();
                if (name.includes(query.toLowerCase()) || preview.includes(query.toLowerCase())) {
                    item.style.display = 'flex';
                } else {
                    item.style.display = 'none';
                }
            });
        }

        function filterChats(filter) {
            state.currentFilter = filter;
            
            document.querySelectorAll('.chat-tab').forEach(tab => {
                tab.classList.remove('active');
            });
            event.currentTarget.classList.add('active');
            
            renderConversations();
        }

        function startNewChat() {
            showToast('New chat functionality would open a contact selector');
        }

        function renderMessages() {
            const container = document.getElementById('messagesContainer');
            container.innerHTML = currentMessages.map(msg => {
                if (msg.type === 'date') {
                    return `<div class="message-date">${msg.text}</div>`;
                }

                const isReceived = msg.type === 'received';
                const avatarHtml = isReceived ? `
                    <div class="message-avatar avatar ${msg.avatar}">
                        <div class="avatar-initials" style="font-size: 14px;">${msg.initials}</div>
                    </div>
                ` : '';

                const reactionsHtml = msg.reactions ? `
                    <div class="message-reactions">
                        ${msg.reactions.map(r => `
                            <div class="reaction" onclick="toggleReaction(${msg.id}, '${r.emoji}')">
                                <span>${r.emoji}</span>
                                <span class="reaction-count">${r.count}</span>
                            </div>
                        `).join('')}
                    </div>
                ` : '';

                const replyHtml = msg.replyTo ? `
                    <div class="replied-message">
                        <div class="replied-author">${msg.replyTo.author}</div>
                        <div>${msg.replyTo.text}</div>
                    </div>
                ` : '';

                let contentHtml = '';
                if (msg.voiceMessage) {
                    contentHtml = generateVoiceMessage(msg.id, msg.duration || 45);
                } else if (msg.media) {
                    contentHtml = `
                        <div class="media-message" onclick="previewImage('${msg.media}')">
                            <img src="${msg.media}" alt="Media">
                        </div>
                    `;
                } else if (msg.file) {
                    contentHtml = `
                        <div class="file-message">
                            <div class="file-icon">📄</div>
                            <div class="file-info">
                                <div class="file-name">${msg.file.name}</div>
                                <div class="file-size">${msg.file.size}</div>
                            </div>
                            <button class="file-download">⬇</button>
                        </div>
                    `;
                }
                if (msg.text) {
                    contentHtml += `<div class="message-text">${msg.text}</div>`;
                }

                return `
                    <div class="message ${msg.type}" data-message-id="${msg.id}" oncontextmenu="showContextMenu(event, ${msg.id})">
                        ${avatarHtml}
                        <div class="message-content-wrapper">
                            <div class="message-bubble">
                                ${replyHtml}
                                ${contentHtml}
                            </div>
                            <div class="message-meta">
                                <span class="message-time">${msg.time}</span>
                                ${msg.status ? `<span class="message-status">${msg.status}</span>` : ''}
                            </div>
                            ${reactionsHtml}
                        </div>
                    </div>
                `;
            }).join('');

            setTimeout(() => {
                container.scrollTop = container.scrollHeight;
            }, 100);
        }

        function generateVoiceMessage(id, duration) {
            const bars = Array.from({length: 30}, () => Math.random() * 100);
            const minutes = Math.floor(duration / 60);
            const seconds = duration % 60;
            const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;
            
            return `
                <div class="voice-message">
                    <button class="voice-play-btn" onclick="toggleVoicePlayback(${id}, event)">
                        <span class="play-icon">▶️</span>
                    </button>
                    <div class="voice-waveform" id="waveform-${id}">
                        ${bars.map((height, i) => `<div class="wave-bar" style="height: ${height}%"></div>`).join('')}
                    </div>
                    <div class="voice-duration">${timeStr}</div>
                </div>
            `;
        }

        function toggleVoicePlayback(id, event) {
            event.stopPropagation();
            const btn = event.currentTarget;
            const icon = btn.querySelector('.play-icon');
            const isPlaying = btn.classList.contains('playing');
            
            if (isPlaying) {
                btn.classList.remove('playing');
                icon.textContent = '▶️';
            } else {
                btn.classList.add('playing');
                icon.textContent = '⏸';
                
                setTimeout(() => {
                    btn.classList.remove('playing');
                    icon.textContent = '▶️';
                }, 3000);
            }
        }

        async function sendMessage() {
            const input = document.getElementById("messageInput");
            const text = input.value.trim();
            if (!text) return;

            const chatId = state.currentChatId;
            const chatRef = doc(db, "chats", chatId);

            const chatSnap = await getDoc(chatRef);
            const chat = chatSnap.data();

            const receiverIds = chat.participants.filter(
                id => id !== currentUser.id
            );

            await addDoc(collection(db, "chats", chatId, "messages"), {
                chatId,
                text,
                senderId: currentUser.id,
                senderRole: currentUser.role,
                receiverIds,
                schoolId: currentUser.schoolName,
                attachments: [],
                readBy: [currentUser.id],
                isDeleted: false,
                createdAt: serverTimestamp()
            });

            await updateDoc(chatRef, {
                lastMessage: text,
                lastMessageAt: serverTimestamp()
            });

            input.value = "";
        }


        function simulateResponse() {
            setTimeout(() => {
                showTypingIndicator(true);
            }, 2000);

            setTimeout(() => {
                showTypingIndicator(false);
                
                const responses = [
                    'That\'s interesting! Tell me more 😊',
                    'Absolutely! I completely agree',
                    'Sounds good to me!',
                    'Let me think about that...',
                    'Great idea! 🎉',
                    'I see what you mean',
                    'Perfect! When should we start?',
                    'Thanks for sharing that!'
                ];
                
                const response = {
                    id: currentMessages.length + 1,
                    type: 'received',
                    text: responses[Math.floor(Math.random() * responses.length)],
                    time: getCurrentTime(),
                    avatar: 'gradient-1',
                    initials: 'SR'
                };
                
                currentMessages.push(response);
                renderMessages();
                updateConversationPreview(response.text);
                
                if (state.settings.sound) {
                    playNotificationSound();
                }
            }, 4500);
        }

        function showTypingIndicator(show) {
            const indicator = document.querySelector('.typing-indicator');
            const status = document.querySelector('.online-status');
            
            if (show) {
                indicator.classList.remove('hidden');
                status.style.display = 'none';
            } else {
                indicator.classList.add('hidden');
                status.style.display = 'block';
            }
        }

        function updateConversationPreview(text) {
            const conv = conversations.find(c => c.id === state.currentChatId);
            if (conv) {
                conv.lastMessage = text;
                conv.time = 'now';
                renderConversations();
            }
        }

        function getCurrentTime() {
            const now = new Date();
            return now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        }

        function handleInputKeydown(event) {
            if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                sendMessage();
            }
        }

        function autoResizeTextarea(textarea) {
            textarea.style.height = 'auto';
            textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
        }

        function handleFileSelect(event) {
            const files = Array.from(event.target.files);
            
            files.forEach(file => {
                if (file.type.startsWith('image/')) {
                    const reader = new FileReader();
                    reader.onload = function(e) {
                        const newMessage = {
                            id: currentMessages.length + 1,
                            type: 'sent',
                            media: e.target.result,
                            time: getCurrentTime(),
                            status: '✓✓'
                        };
                        currentMessages.push(newMessage);
                        renderMessages();
                        updateConversationPreview('📷 Photo');
                    };
                    reader.readAsDataURL(file);
                } else {
                    const newMessage = {
                        id: currentMessages.length + 1,
                        type: 'sent',
                        file: {
                            name: file.name,
                            size: formatFileSize(file.size)
                        },
                        time: getCurrentTime(),
                        status: '✓✓'
                    };
                    currentMessages.push(newMessage);
                    renderMessages();
                    updateConversationPreview('📎 ' + file.name);
                }
            });
            
            event.target.value = '';
        }

        function formatFileSize(bytes) {
            if (bytes < 1024) return bytes + ' B';
            if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
            return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
        }

        function startVoiceRecording() {
            state.isRecording = true;
            state.recordingStartTime = Date.now();
            
            document.getElementById('normalInput').classList.add('hidden');
            document.getElementById('recordingUI').classList.remove('hidden');
            
            updateRecordingTime();
            state.recordingInterval = setInterval(updateRecordingTime, 1000);
            
            showToast('Recording... Tap send when done');
        }

        function updateRecordingTime() {
            if (!state.isRecording) return;
            
            const elapsed = Math.floor((Date.now() - state.recordingStartTime) / 1000);
            const minutes = Math.floor(elapsed / 60);
            const seconds = elapsed % 60;
            document.getElementById('recordingTime').textContent = 
                `${minutes}:${seconds.toString().padStart(2, '0')}`;
        }

        function cancelRecording() {
            state.isRecording = false;
            clearInterval(state.recordingInterval);
            
            document.getElementById('normalInput').classList.remove('hidden');
            document.getElementById('recordingUI').classList.add('hidden');
        }

        function sendVoiceMessage() {
            const duration = Math.floor((Date.now() - state.recordingStartTime) / 1000);
            
            const newMessage = {
                id: currentMessages.length + 1,
                type: 'sent',
                voiceMessage: true,
                duration: duration,
                time: getCurrentTime(),
                status: '✓✓'
            };
            
            currentMessages.push(newMessage);
            renderMessages();
            updateConversationPreview('🎤 Voice message');
            
            cancelRecording();
        }

        function toggleEmojiPicker() {
            const picker = document.getElementById('emojiPicker');
            picker.classList.toggle('active');
        }

        function populateEmojiPicker(category) {
            const grid = document.getElementById('emojiGrid');
            const emojis = emojiCategories[category];
            
            grid.innerHTML = emojis.map(emoji => 
                `<div class="emoji-item" onclick="insertEmoji('${emoji}')">${emoji}</div>`
            ).join('');
        }

        function selectEmojiCategory(category, event) {
            document.querySelectorAll('.emoji-category').forEach(btn => {
                btn.classList.remove('active');
            });
            event.currentTarget.classList.add('active');
            
            populateEmojiPicker(category);
        }

        function filterEmojis(query) {
            if (!query) {
                populateEmojiPicker('smileys');
                return;
            }
            
            const grid = document.getElementById('emojiGrid');
            grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 20px; color: var(--text-secondary);">Type to search emojis...</div>';
        }

        function insertEmoji(emoji) {
            const input = document.getElementById('messageInput');
            const cursorPos = input.selectionStart;
            const textBefore = input.value.substring(0, cursorPos);
            const textAfter = input.value.substring(cursorPos);
            
            input.value = textBefore + emoji + textAfter;
            input.focus();
            
            const newCursorPos = cursorPos + emoji.length;
            input.setSelectionRange(newCursorPos, newCursorPos);
            
            autoResizeTextarea(input);
        }

        function showContextMenu(event, messageId) {
            event.preventDefault();
            state.selectedMessageId = messageId;
            
            const menu = document.getElementById('contextMenu');
            menu.classList.add('active');
            
            const x = Math.min(event.pageX, window.innerWidth - 200);
            const y = Math.min(event.pageY, window.innerHeight - 300);
            menu.style.left = x + 'px';
            menu.style.top = y + 'px';
        }

        function hideContextMenu() {
            document.getElementById('contextMenu').classList.remove('active');
        }

        function replyToMessage() {
            const message = currentMessages.find(m => m.id === state.selectedMessageId);
            if (message && message.text) {
                state.replyingTo = {
                    author: message.type === 'received' ? 'Sarah Rodriguez' : 'You',
                    text: message.text
                };
                
                const preview = document.getElementById('replyPreview');
                preview.classList.remove('hidden');
                document.getElementById('replyAuthor').textContent = state.replyingTo.author;
                document.getElementById('replyText').textContent = state.replyingTo.text;
                document.getElementById('messageInput').focus();
            }
            hideContextMenu();
        }

        function closeReply() {
            state.replyingTo = null;
            document.getElementById('replyPreview').classList.add('hidden');
        }

        function forwardMessage() {
            showToast('Forward to... (would show contact selector)');
            hideContextMenu();
        }

        function copyMessage() {
            const message = currentMessages.find(m => m.id === state.selectedMessageId);
            if (message && message.text) {
                navigator.clipboard.writeText(message.text).then(() => {
                    showToast('Message copied!');
                });
            }
            hideContextMenu();
        }

        function reactToMessage() {
            const message = currentMessages.find(m => m.id === state.selectedMessageId);
            if (message) {
                if (!message.reactions) message.reactions = [];
                const existingReaction = message.reactions.find(r => r.emoji === '❤️');
                if (existingReaction) {
                    existingReaction.count++;
                } else {
                    message.reactions.push({ emoji: '❤️', count: 1 });
                }
                renderMessages();
            }
            hideContextMenu();
        }

        function toggleReaction(messageId, emoji) {
            const message = currentMessages.find(m => m.id === messageId);
            if (message && message.reactions) {
                const reaction = message.reactions.find(r => r.emoji === emoji);
                if (reaction) {
                    reaction.count++;
                    renderMessages();
                }
            }
        }

        function starMessage() {
            showToast('Message starred!');
            hideContextMenu();
        }

        function deleteMessage() {
            if (confirm('Delete this message?')) {
                currentMessages = currentMessages.filter(m => m.id !== state.selectedMessageId);
                renderMessages();
                showToast('Message deleted');
            }
            hideContextMenu();
        }

        function toggleProfileModal() {
            document.getElementById('profileModal').classList.toggle('active');
        }

        function openSettings() {
            document.getElementById('settingsModal').classList.add('active');
        }

        function closeSettings() {
            document.getElementById('settingsModal').classList.remove('active');
        }

        function closeModalOnOverlay(event, modalId) {
            if (event.target.id === modalId) {
                document.getElementById(modalId).classList.remove('active');
            }
        }

        function previewImage(src) {
            document.getElementById('previewImage').src = src;
            document.getElementById('imagePreviewModal').classList.add('active');
        }

        function closeImagePreview() {
            document.getElementById('imagePreviewModal').classList.remove('active');
        }

        function toggleSetting(setting) {
            state.settings[setting] = !state.settings[setting];
            console.log('Setting changed:', setting, state.settings[setting]);
        }

        function searchInChat() {
            showToast('Search in chat...');
        }

        function makeVoiceCall() {
            showToast('Starting voice call...');
        }

        function makeVideoCall() {
            showToast('Starting video call...');
        }

        function openChatMenu() {
            showToast('Chat menu...');
        }

        function closeMobileChat() {
            document.getElementById('sidebar').classList.add('mobile-open');
        }

        function showToast(message) {
            const toast = document.getElementById('toast');
            toast.textContent = message;
            toast.classList.add('active');
            
            setTimeout(() => {
                toast.classList.remove('active');
            }, 3000);
        }

        function playNotificationSound() {
            console.log('🔔 Notification sound');
        }

        function setupEventListeners() {
            document.addEventListener('click', function(event) {
                const picker = document.getElementById('emojiPicker');
                const emojiBtn = event.target.closest('[onclick*="toggleEmojiPicker"]');
                if (!picker.contains(event.target) && !emojiBtn && picker.classList.contains('active')) {
                    picker.classList.remove('active');
                }
            });

            document.addEventListener('click', function(event) {
                const menu = document.getElementById('contextMenu');
                if (!menu.contains(event.target) && event.button !== 2) {
                    hideContextMenu();
                }
            });

            let resizeTimeout;
            window.addEventListener('resize', function() {
                clearTimeout(resizeTimeout);
                resizeTimeout = setTimeout(() => {
                    if (window.innerWidth > 768) {
                        document.getElementById('sidebar').classList.remove('mobile-open');
                    }
                }, 250);
            });

            let longPressTimeout;
            document.getElementById('messagesContainer').addEventListener('touchstart', function(e) {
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

            document.getElementById('messagesContainer').addEventListener('touchend', function() {
                clearTimeout(longPressTimeout);
            });

            document.getElementById('messagesContainer').addEventListener('touchmove', function() {
                clearTimeout(longPressTimeout);
            });
        }

        init();
        // expose functions for inline HTML usage
        window.handleInputKeydown = handleInputKeydown;
        window.autoResizeTextarea = autoResizeTextarea;
        window.searchConversations = searchConversations;
        window.selectConversation = selectConversation;
        window.sendMessage = sendMessage;
        window.toggleEmojiPicker = toggleEmojiPicker;
        window.filterChats = filterChats;
        window.startNewChat = startNewChat;


         window.addEventListener('DOMContentLoaded', function() {
        const userName = localStorage.getItem('userName');
        
        if (userName) {
          document.getElementById('currentChatName').textContent = userName;
        } else {
          // If no user is logged in, redirect to login page
          window.location.href = "login.html";
        }
      });
