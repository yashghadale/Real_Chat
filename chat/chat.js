import {
  getDatabase,
  ref,
  set,
  onDisconnect,
  onValue,
  serverTimestamp as rtdbTimestamp
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

const rtdb = getDatabase(undefined, 
  "https://classess-chat-default-rtdb.asia-southeast1.firebasedatabase.app"
);

function emailKey(email) {
  return email.replace(/[.@]/g, "_");
}


import { 
          auth, 
          db, 
          onAuthStateChanged, 
          collection, 
          onSnapshot, 
          query, 
          orderBy,
          serverTimestamp,
          addDoc,
          doc,
          setDoc,
          updateDoc,
          getDoc,
          arrayUnion
    } from "../firebase-auth.js";
        let currentUser, selectedUserEmail;

    const groupChatBtn = document.getElementById('groupChatBtn');

    groupChatBtn.onclick = () => {
    // Collect visible users in chat.html
    const visibleUsers = [];
    document.querySelectorAll('#users .user-card').forEach(div => {
        visibleUsers.push(div.textContent.trim());
    });

    // Pass them via localStorage
    localStorage.setItem('groupChatUsers', JSON.stringify(visibleUsers));

    // Open group_chat.html
    window.location.href = 'group_chat.html';
    };

    const usersDiv = document.getElementById('users');
    const messagesDiv = document.getElementById('messages');
    const chatInputDiv = document.getElementById('chat-input');
    const chatHeader = document.getElementById('chat-header');

    function hasCommonClass(a = [], b = []) {
      return a.some(cls => b.includes(cls));
    }


    onAuthStateChanged(auth, async user => {
      if (!user) return window.location.href = "login.html";
      currentUser = user;
      
      // Set presence in Realtime Database
      const myStatusRef = ref(rtdb, `status/${emailKey(currentUser.email)}`);

      set(myStatusRef, {
        state: "online",
        lastSeen: rtdbTimestamp()
      });

      onDisconnect(myStatusRef).set({
        state: "offline",
        lastSeen: rtdbTimestamp()
      });

      const usersRef = collection(db, 'users');

      onSnapshot(usersRef, snapshot => {
        let allUsers = [];
        snapshot.forEach(d => allUsers.push(d.data()));

        //  current user's Firestore doc
        const me = allUsers.find(u => u.email === currentUser.email);
        if (!me) return;

        usersDiv.innerHTML = "";

       
        // STUDENT RULES
       
        if (me.role === "student") {
          allUsers.forEach(u => {
            if (u.email === me.email) return;

            const sameClass =
              (u.role === "student" || u.role === "teacher") &&
              hasCommonClass(me.className || [], u.className || []);

            const isMyParent =
              u.role === "parent" &&
              Array.isArray(me.parentIds) &&
              me.parentIds.includes(u.id);

            if (sameClass || isMyParent) {
              renderUser(u);
            }
          });
        }

       
        // TEACHER RULES
        
        if (me.role === "teacher") {

        //  Students of same class
        const classStudents = allUsers.filter(
            u =>
            u.role === "student" &&
            hasCommonClass(me.className || [], u.className || [])
        );

        // Parents of those students
        const parentIds = new Set();
        classStudents.forEach(s => {
            if (Array.isArray(s.parentIds)) {
            s.parentIds.forEach(pid => parentIds.add(pid));
            }
        });

        allUsers.forEach(u => {
            // skip self
            if (u.email === me.email) return;

            const isStudent =
            u.role === "student" &&
            hasCommonClass(me.className || [], u.className || []);

            const isParent =
            u.role === "parent" &&
            parentIds.has(u.id);

            // NEW: all teachers of same school
            const isTeacherSameSchool =
            u.role === "teacher" &&
            u.schoolName === me.schoolName;

            if (isStudent || isParent || isTeacherSameSchool) {
            renderUser(u);
            }
        });
        }

      });
    });

    function renderUser(u) {
      const div = document.createElement('div');
      div.classList.add('user-card');

      const dot = document.createElement('span');
      dot.className = 'status-dot';

      div.innerHTML = `
        <div class="user-avatar">${u.name ? u.name[0].toUpperCase() : 'U'}</div>
        <div>${u.name || u.email}</div>
      `;

      div.appendChild(dot);

      div.onclick = () => openChat(u.email, u.name || u.email);
      usersDiv.appendChild(div);

      // Presence indicator
      const statusRef = ref(rtdb, `status/${emailKey(u.email)}`);
      onValue(statusRef, snap => {
        const data = snap.val(); 
        if (data?.state === "online") {
        dot.classList.add("online");
        dot.classList.remove("offline");
        dot.title = "Online";
      } else {
        dot.classList.add("offline");
        dot.classList.remove("online");
        dot.title = data?.lastSeen
          ? `Last seen: ${new Date(data.lastSeen).toLocaleString()}`
          : "Offline";
      }

      });
    }


    let unsubscribeMessages = null;

    async function openChat(email, name) {
      selectedUserEmail = email;
      chatHeader.textContent = name;
      chatInputDiv.style.display = 'flex';
      messagesDiv.innerHTML = "";

      const chatId = [currentUser.email, selectedUserEmail].sort().join('_');
      const chatDocRef = doc(db, 'chats', chatId);

      // Create chat document if it doesn't exist
      await setDoc(
        chatDocRef,
        {
          chatName: name,
          chatType: "direct",
          createdBy: currentUser.email,
          isArchived: false,
          lastMessage: "",
          lastMessageAt: serverTimestamp(),
          participants: [currentUser.email, selectedUserEmail],
          schoolId: "school_01"
        },
        { merge: true } // IMPORTANT
      );

      // Messages subcollection
      const chatRef = collection(db, 'chats', chatId, 'messages');
      const q = query(chatRef, orderBy('createdAt'));

      if (unsubscribeMessages) unsubscribeMessages();

      unsubscribeMessages = onSnapshot(q, snapshot => {
        messagesDiv.innerHTML = "";
        snapshot.forEach(doc => {
          const msg = doc.data();
          const div = document.createElement('div');
          div.classList.add('message');

          if (msg.senderId === currentUser.email) {
            div.classList.add('sent');
          } else {
            div.classList.add('received');
          }

          div.textContent = msg.text;
          messagesDiv.appendChild(div);
        });

        messagesDiv.scrollTop = messagesDiv.scrollHeight;
      });
    }


    window.sendMessage = async function () {
      try {
        const text = document.getElementById('messageInput').value.trim();
        if (!text || !selectedUserEmail) return;

        const chatId = [currentUser.email, selectedUserEmail]
          .sort()
          .join('_');

        const chatDocRef = doc(db, 'chats', chatId);
        const messagesRef = collection(db, 'chats', chatId, 'messages');

        // Add message
        await addDoc(messagesRef, {
          attachments: [],
          chatId: chatId,
          createdAt: serverTimestamp(),
          isDeleted: false,
          readBy: [],
          receiverIds: [selectedUserEmail],
          schoolId: "school_01",
          senderId: currentUser.email,
          senderRole: "student", 
          text: text
        });

        // Update chat document fields
        await updateDoc(chatDocRef, {
          lastMessage: text,
          lastMessageAt: serverTimestamp()
        });

        document.getElementById('messageInput').value = '';
      } catch (err) {
        console.error("Send message failed:", err);
        alert("Message not sent. Check console.");
      }
    };