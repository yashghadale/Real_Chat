// all-conversations.js
import { db } from "../firebase-auth.js";
import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";

// ==================== CONSTANTS ====================
const USERS_COLLECTION = "users";
const CHATS_COLLECTION = "chats";
const MESSAGES_SUBCOLLECTION = "messages";

// ==================== STATE MANAGEMENT ====================
let conversationsData = [];
let currentFilters = {
    flaggedOnly: false,
    conversationType: 'all',
    dateRange: 'this-week',
    customDate: null,
    searchTerm: ''
};

let currentPage = 1;
const itemsPerPage = 14;

// ==================== FIREBASE FUNCTIONS ====================

// Fetch all conversations for the current user from Firestore
async function fetchUserConversations(currentUserId, schoolId) {
    try {
        console.log("Fetching conversations for user:", currentUserId, "in school:", schoolId);
        
        // Query chats where current user is a participant
        const chatsQuery = query(
            collection(db, CHATS_COLLECTION),
            where("participants", "array-contains", currentUserId),
            where("schoolId", "==", schoolId),
            where("isArchived", "==", false)
        );

        const chatsSnapshot = await getDocs(chatsQuery);
        console.log("Found", chatsSnapshot.size, "conversations");
        
        const conversations = [];

        for (const chatDoc of chatsSnapshot.docs) {
            try {
                const chatData = chatDoc.data();
                
                // Get other participant(s) details
                const otherParticipants = chatData.participants.filter(id => id !== currentUserId);
                const participantsInfo = await getParticipantsInfo(otherParticipants);
                
                // Get flagged message count
                const flaggedCount = await getFlaggedMessagesCount(chatDoc.id);
                
                // Determine conversation type
                const conversationType = determineConversationType(chatData, participantsInfo, currentUserId);
                
                // Format conversation for display
                const conversation = {
                    id: chatDoc.id,
                    chatId: chatDoc.id,
                    participants: formatParticipants(chatData, participantsInfo),
                    participantsInfo: participantsInfo,
                    flagged: flaggedCount,
                    type: conversationType,
                    lastActivity: formatTimeAgo(chatData.lastMessageAt),
                    date: formatDate(chatData.lastMessageAt),
                    lastMessage: chatData.lastMessage || "No messages yet",
                    chatType: chatData.chatType || "direct",
                    isGroup: chatData.chatType === "group",
                    groupName: chatData.chatName || "",
                    createdAt: chatData.createdAt,
                    lastMessageAt: chatData.lastMessageAt,
                    // Add raw timestamp for sorting
                    rawTimestamp: chatData.lastMessageAt?.toDate ? 
                                 chatData.lastMessageAt.toDate().getTime() : 
                                 new Date(chatData.lastMessageAt || 0).getTime()
                };

                conversations.push(conversation);
            } catch (error) {
                console.error(`Error processing chat ${chatDoc.id}:`, error);
            }
        }
        
        // Client-side sorting by last message timestamp
        conversations.sort((a, b) => b.rawTimestamp - a.rawTimestamp);

        console.log("Processed and sorted", conversations.length, "conversations");
        return conversations;
    } catch (error) {
        console.error("Error fetching conversations:", error);
        
        // If it's an index error, show helpful message
        if (error.code === 'failed-precondition') {
            console.error("INDEX REQUIRED: Create composite index for:");
            console.error("- Collection: chats");
            console.error("- Fields: participants (array-contains), schoolId (==), isArchived (==), lastMessageAt (desc)");
            console.error("Click the link in error message or go to Firebase Console → Firestore → Indexes");
        }
        
        // Return empty array instead of throwing error
        return [];
    }
}

// Get participants information from users collection
async function getParticipantsInfo(userIds) {
    const participants = [];
    
    for (const userId of userIds) {
        try {
            const userDoc = await getDoc(doc(db, USERS_COLLECTION, userId));
            if (userDoc.exists()) {
                const userData = userDoc.data();
                participants.push({
                    id: userId,
                    name: userData.name || "Unknown User",
                    role: userData.role || "unknown",
                    email: userData.email || "",
                    className: userData.className || []
                });
            } else {
                participants.push({
                    id: userId,
                    name: `User ${userId}`,
                    role: "unknown",
                    email: "",
                    className: []
                });
            }
        } catch (error) {
            console.error(`Error fetching user ${userId}:`, error);
            participants.push({
                id: userId,
                name: `User ${userId}`,
                role: "error",
                email: "",
                className: []
            });
        }
    }
    
    return participants;
}

// Get flagged messages count for a chat
async function getFlaggedMessagesCount(chatId) {
    try {
        // Since we don't have a 'isFlagged' field, we'll use a placeholder
        // You can implement actual flagging logic based on your requirements
        return Math.floor(Math.random() * 3); // Random 0-2 for demo
    } catch (error) {
        console.error(`Error counting flagged messages for chat ${chatId}:`, error);
        return 0;
    }
}

// Determine conversation type based on participants
function determineConversationType(chatData, participantsInfo, currentUserId) {
    if (chatData.chatType === "group") {
        if (chatData.chatName?.toLowerCase().includes("class") || 
            chatData.chatName?.toLowerCase().includes("channel")) {
            return "class-channel";
        } else if (chatData.chatName?.toLowerCase().includes("family") || 
                   chatData.chatName?.toLowerCase().includes("parent")) {
            return "family-channel";
        }
        return "group";
    }
    
    // Direct chats - determine type based on participants' roles
    if (participantsInfo.length === 1) {
        const participant = participantsInfo[0];
        
        // Get current user's role from localStorage
        const currentUser = JSON.parse(localStorage.getItem('currentUser')) || {};
        const currentUserRole = currentUser.role || "teacher";
        
        if (currentUserRole === "teacher" && participant.role === "student") {
            return "teacher-student";
        } else if (currentUserRole === "teacher" && participant.role === "parent") {
            return "teacher-family";
        } else if (currentUserRole === "teacher" && participant.role === "teacher") {
            return "teacher-teacher";
        } else if (currentUserRole === "student" && participant.role === "teacher") {
            return "teacher-student";
        } else if (currentUserRole === "parent" && participant.role === "teacher") {
            return "teacher-family";
        } else if (currentUserRole === "admin") {
            return "admin-conversation";
        }
    }
    
    return "direct";
}

// Format participants for display
function formatParticipants(chatData, participantsInfo) {
    if (chatData.chatType === "group") {
        return chatData.chatName || "Group Chat";
    }
    
    // Direct chat
    if (participantsInfo.length === 1) {
        return participantsInfo[0].name;
    } else if (participantsInfo.length > 1) {
        return participantsInfo.map(p => p.name).join(" <> ");
    }
    
    return "Unknown Participants";
}

// Format time ago for display
function formatTimeAgo(timestamp) {
    if (!timestamp) return "Never";
    
    try {
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        
        if (diffMins < 1) return "Just now";
        if (diffMins < 60) return `${diffMins} mins ago`;
        if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
        if (diffDays < 30) return `${Math.floor(diffDays / 7)} week${Math.floor(diffDays / 7) > 1 ? 's' : ''} ago`;
        
        return formatDate(date);
    } catch (error) {
        console.error("Error formatting time:", error);
        return "Unknown time";
    }
}

// Format date as YYYY-MM-DD
function formatDate(timestamp) {
    if (!timestamp) return "";
    
    try {
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        return date.toISOString().split('T')[0];
    } catch (error) {
        console.error("Error formatting date:", error);
        return "";
    }
}

// ==================== TABLE FUNCTIONS ====================

// Initialize the table with data from Firestore
async function initTable() {
    try {
        // Show loading state
        showLoading(true);
        
        // Get current user info from localStorage
        const currentUser = JSON.parse(localStorage.getItem('currentUser'));
        const authUser = JSON.parse(localStorage.getItem('authUser'));
        
        let userId, schoolId, userRole;
        
        if (currentUser && currentUser.id) {
            userId = currentUser.id;
            schoolId = currentUser.schoolId || "SCH001";
            userRole = currentUser.role;
        } else if (authUser && authUser.uid) {
            // Try to get user data from users collection
            userId = authUser.uid;
            schoolId = "SCH001"; // Default
            userRole = "teacher"; // Default
        } else {
            // Default for testing
            userId = "T3001";
            schoolId = "SCH001";
            userRole = "teacher";
        }
        
        console.log("Initializing table with user:", { userId, schoolId, userRole });
        
        if (!userId || !schoolId) {
            showError("User information not found. Please log in again.");
            showLoading(false);
            return;
        }
        
        // Store user role in localStorage for later use
        if (!currentUser) {
            localStorage.setItem('currentUser', JSON.stringify({
                id: userId,
                schoolId: schoolId,
                role: userRole
            }));
        }
        
        // Fetch conversations from Firestore
        conversationsData = await fetchUserConversations(userId, schoolId);
        console.log("Loaded", conversationsData.length, "conversations");
        
        // Render table
        renderTable();
        updateStats();
        
        // Hide loading
        showLoading(false);
    } catch (error) {
        console.error("Error initializing table:", error);
        showError("Failed to load conversations. Please try again.");
        showLoading(false);
    }
}

// Show loading state
function showLoading(isLoading) {
    const tableBody = document.getElementById('tableBody');
    
    if (isLoading) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 40px;">
                    <div class="loading-spinner"></div>
                    <p style="margin-top: 10px; color: #6c757d;">Loading conversations...</p>
                </td>
            </tr>
        `;
        
        // Add loading spinner styles
        const style = document.createElement('style');
        style.textContent = `
            .loading-spinner {
                border: 3px solid #f3f3f3;
                border-top: 3px solid #007bff;
                border-radius: 50%;
                width: 40px;
                height: 40px;
                animation: spin 1s linear infinite;
                margin: 0 auto;
            }
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
        `;
        if (!document.querySelector('#loading-spinner-style')) {
            style.id = 'loading-spinner-style';
            document.head.appendChild(style);
        }
    }
}

// Show error message
function showError(message) {
    const tableBody = document.getElementById('tableBody');
    tableBody.innerHTML = `
        <tr>
            <td colspan="5" style="text-align: center; padding: 40px; color: #dc3545;">
                <i class="fas fa-exclamation-circle" style="font-size: 24px; margin-bottom: 10px;"></i>
                <p>${message}</p>
                <button onclick="location.reload()" class="btn-refresh" style="
                    background: #007bff;
                    color: white;
                    border: none;
                    padding: 8px 16px;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 14px;
                    margin-top: 10px;">
                    <i class="fas fa-redo"></i> Refresh
                </button>
            </td>
        </tr>
    `;
}

// Render table based on current filters and page
function renderTable() {
    const filteredConversations = filterConversations();
    const paginatedConversations = paginateConversations(filteredConversations);
    const tableBody = document.getElementById('tableBody');

    // Clear table
    tableBody.innerHTML = '';

    if (paginatedConversations.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 40px; color: #6c757d;">
                    <i class="fas fa-comment-slash" style="font-size: 24px; margin-bottom: 10px;"></i>
                    <p>No conversations found</p>
                    ${currentFilters.searchTerm || currentFilters.flaggedOnly || currentFilters.conversationType !== 'all' || currentFilters.dateRange !== 'all' ? 
                        '<p style="font-size: 14px;">Try changing your filters</p>' : 
                        '<p style="font-size: 14px;">Start a conversation to see it here</p>'}
                </td>
            </tr>
        `;
        return;
    }

    // Render rows
    paginatedConversations.forEach(conversation => {
        const row = document.createElement('tr');
        
        // Add click handler for viewing conversation
        row.addEventListener('click', () => {
            viewConversation(conversation.chatId);
        });
        row.style.cursor = 'pointer';

        // Get type label
        const typeLabel = getTypeLabel(conversation.type);
        
        // Create participants display
        const participantsHtml = createParticipantsHtml(conversation);

        row.innerHTML = `
            <td>
                <div class="conversation-cell">
                    <div class="conversation-participants">${participantsHtml}</div>
                    ${conversation.lastMessage && conversation.lastMessage !== "No messages yet" ? 
                        `<div class="conversation-preview">${conversation.lastMessage}</div>` : 
                        ''
                    }
                    <div class="conversation-date">${conversation.date}</div>
                </div>
            </td>
            <td>
                <span class="flagged-count ${conversation.flagged > 0 ? 'has-flags' : ''}">
                    ${conversation.flagged}
                    ${conversation.flagged > 0 ? '<i class="fas fa-flag"></i>' : ''}
                </span>
            </td>
            <td>
                <span class="conversation-type type-${conversation.type}">
                    ${typeLabel}
                </span>
            </td>
            <td class="time-ago">
                <i class="far fa-clock"></i>
                ${conversation.lastActivity}
            </td>
            <td class="actions-cell">
                <button class="actions-menu" onclick="event.stopPropagation(); showActionsMenu(event, '${conversation.chatId}')">
                    <i class="fas fa-ellipsis-v"></i>
                </button>
            </td>
        `;

        tableBody.appendChild(row);
    });

    // Update pagination info
    updatePaginationInfo(filteredConversations.length);

    // Update filter status display
    updateFilterStatus();
}

// Create participants HTML
function createParticipantsHtml(conversation) {
    if (conversation.isGroup) {
        return `
            <div class="group-conversation">
                <i class="fas fa-users group-icon"></i>
                <span class="group-name">${conversation.groupName || 'Group Chat'}</span>
                <span class="member-count">(${conversation.participantsInfo?.length || 0})</span>
            </div>
        `;
    }
    
    if (conversation.participantsInfo && conversation.participantsInfo.length > 0) {
        return conversation.participantsInfo.map(participant => {
            return `
                <div class="participant">
                    <span class="participant-name">${participant.name}</span>
                    <span class="participant-role role-${participant.role}">${participant.role}</span>
                </div>
            `;
        }).join('');
    }
    
    return conversation.participants;
}

// View conversation (redirect to chat page)
function viewConversation(chatId) {
    console.log("Viewing conversation:", chatId);
    // Redirect to chat page with the conversation ID
    window.location.href = `../chat.html?chatId=${chatId}`;
}

// Show actions menu
function showActionsMenu(event, chatId) {
    event.preventDefault();
    event.stopPropagation();
    
    // Remove any existing menus
    const existingMenu = document.querySelector('.actions-context-menu');
    if (existingMenu) existingMenu.remove();
    
    // Create new menu
    const menu = document.createElement('div');
    menu.className = 'actions-context-menu';
    menu.innerHTML = `
        <div class="menu-item" onclick="archiveConversation('${chatId}')">
            <i class="fas fa-archive"></i> Archive
        </div>
        <div class="menu-item" onclick="flagConversation('${chatId}')">
            <i class="fas fa-flag"></i> Flag
        </div>
        <div class="menu-item" onclick="viewConversationDetails('${chatId}')">
            <i class="fas fa-info-circle"></i> View Details
        </div>
    `;
    
    // Position menu near the click
    const rect = event.target.getBoundingClientRect();
    menu.style.position = 'fixed';
    menu.style.left = `${rect.left}px`;
    menu.style.top = `${rect.bottom + 5}px`;
    
    document.body.appendChild(menu);
    
    // Close menu when clicking elsewhere
    setTimeout(() => {
        const closeMenu = (e) => {
            if (!menu.contains(e.target)) {
                menu.remove();
                document.removeEventListener('click', closeMenu);
            }
        };
        document.addEventListener('click', closeMenu);
    }, 0);
}

// View conversation details
function viewConversationDetails(chatId) {
    alert(`Viewing details for conversation: ${chatId}\n\nThis would open a detailed view with message history, participants, and flags.`);
}

// Action functions
function archiveConversation(chatId) {
    if (confirm('Archive this conversation?')) {
        console.log('Archiving conversation:', chatId);
        alert('Conversation archived (functionality to be implemented)');
    }
}

function flagConversation(chatId) {
    if (confirm('Flag this conversation for review?')) {
        console.log('Flagging conversation:', chatId);
        alert('Conversation flagged (functionality to be implemented)');
    }
}

// Filter conversations based on current filters
function filterConversations() {
    return conversationsData.filter(conversation => {
        // Flagged filter
        if (currentFilters.flaggedOnly && conversation.flagged === 0) {
            return false;
        }

        // Type filter
        if (currentFilters.conversationType !== 'all' && conversation.type !== currentFilters.conversationType) {
            return false;
        }

        // Date filter
        if (!isInDateRange(conversation.date)) {
            return false;
        }

        // Search filter
        if (currentFilters.searchTerm) {
            const searchLower = currentFilters.searchTerm.toLowerCase();
            const participantsLower = conversation.participants.toLowerCase();
            const typeLabel = getTypeLabel(conversation.type).toLowerCase();

            if (!participantsLower.includes(searchLower) && !typeLabel.includes(searchLower)) {
                return false;
            }
        }

        return true;
    });
}

// Check if date is in selected range
function isInDateRange(dateStr) {
    if (!dateStr) return true;
    
    try {
        const date = new Date(dateStr);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Calculate day difference
        const timeDiff = today.getTime() - date.getTime();
        const dayDiff = Math.floor(timeDiff / (1000 * 60 * 60 * 24));

        switch (currentFilters.dateRange) {
            case 'today':
                return dayDiff === 0;
            case 'yesterday':
                return dayDiff === 1;
            case 'this-week':
                return dayDiff <= 7;
            case 'last-week':
                return dayDiff > 7 && dayDiff <= 14;
            case 'last-30-days':
                return dayDiff <= 30;
            case 'custom':
                if (!currentFilters.customDate) return true;
                const customDate = new Date(currentFilters.customDate);
                return date.toDateString() === customDate.toDateString();
            default:
                return true;
        }
    } catch (error) {
        console.error("Error checking date range:", error);
        return true;
    }
}

// Paginate conversations
function paginateConversations(conversations) {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return conversations.slice(startIndex, endIndex);
}

// Update pagination info
function updatePaginationInfo(totalItems) {
    const start = Math.min((currentPage - 1) * itemsPerPage + 1, totalItems);
    const end = Math.min(currentPage * itemsPerPage, totalItems);
    const total = totalItems;

    const paginationInfo = document.getElementById('paginationInfo');
    if (paginationInfo) {
        paginationInfo.textContent = `Showing ${start} to ${end} of ${total} conversations`;
    }

    // Update page buttons
    updatePaginationButtons(total);
}

// Update pagination buttons
function updatePaginationButtons(totalItems) {
    const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
    const pageButtons = document.querySelectorAll('.pagination-btn[data-page]');

    // Hide all page buttons
    pageButtons.forEach(btn => btn.style.display = 'none');

    // Show relevant page buttons
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - 2);
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage + 1 < maxVisiblePages) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
        const btn = document.querySelector(`.pagination-btn[data-page="${i}"]`);
        if (btn) {
            btn.style.display = 'flex';
            btn.classList.toggle('active', i === currentPage);
        }
    }

    // Update prev/next buttons
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');
    
    if (prevBtn) {
        prevBtn.classList.toggle('disabled', currentPage === 1);
    }
    if (nextBtn) {
        nextBtn.classList.toggle('disabled', currentPage === totalPages || totalPages === 0);
    }

    // Show at least one page button
    if (totalPages === 0) {
        const firstBtn = document.querySelector('.pagination-btn[data-page="1"]');
        if (firstBtn) firstBtn.style.display = 'flex';
    }
}

// Update stats based on filtered conversations
function updateStats() {
    const filteredConversations = filterConversations();
    const totalFlagged = filteredConversations.reduce((sum, conv) => sum + conv.flagged, 0);

    const activeCountEl = document.getElementById('activeConversationsCount');
    const flaggedCountEl = document.getElementById('flaggedCount');
    
    if (activeCountEl) {
        activeCountEl.textContent = filteredConversations.length;
    }
    if (flaggedCountEl) {
        flaggedCountEl.textContent = totalFlagged;
    }
}

// Update filter status display
function updateFilterStatus() {
    const filterStatus = document.getElementById('filterStatus');
    const filterTags = document.getElementById('filterTags');

    if (!filterStatus || !filterTags) return;

    // Clear current tags
    filterTags.innerHTML = '';

    // Add active filter tags
    const activeFilters = [];

    if (currentFilters.flaggedOnly) {
        activeFilters.push({ text: 'Flagged Only', key: 'flaggedOnly' });
    }

    if (currentFilters.conversationType !== 'all') {
        activeFilters.push({
            text: `Type: ${getTypeLabel(currentFilters.conversationType)}`,
            key: 'conversationType'
        });
    }

    if (currentFilters.dateRange !== 'all') {
        let dateText = '';
        switch (currentFilters.dateRange) {
            case 'today': dateText = 'Today'; break;
            case 'yesterday': dateText = 'Yesterday'; break;
            case 'this-week': dateText = 'This Week'; break;
            case 'last-week': dateText = 'Last Week'; break;
            case 'last-30-days': dateText = 'Last 30 Days'; break;
            case 'custom': dateText = `Date: ${currentFilters.customDate}`; break;
        }
        activeFilters.push({ text: dateText, key: 'dateRange' });
    }

    if (currentFilters.searchTerm) {
        activeFilters.push({
            text: `Search: "${currentFilters.searchTerm}"`,
            key: 'searchTerm'
        });
    }

    // Create filter tags
    activeFilters.forEach(filter => {
        const tag = document.createElement('div');
        tag.className = 'filter-tag';
        tag.innerHTML = `
            ${filter.text}
            <button onclick="removeFilter('${filter.key}')">
                <i class="fas fa-times"></i>
            </button>
        `;
        filterTags.appendChild(tag);
    });

    // Show/hide filter status
    filterStatus.style.display = activeFilters.length > 0 ? 'flex' : 'none';
}

// Get type label for display
function getTypeLabel(type) {
    const labels = {
        'teacher-student': 'Teacher-Student',
        'teacher-family': 'Teacher-Family',
        'teacher-teacher': 'Teacher-Teacher',
        'class-channel': 'Class Channel',
        'family-channel': 'Family Channel',
        'group': 'Group Chat',
        'direct': 'Direct Chat',
        'admin-conversation': 'Admin Conversation'
    };
    return labels[type] || type;
}

// Remove a specific filter
function removeFilter(filterKey) {
    switch (filterKey) {
        case 'flaggedOnly':
            currentFilters.flaggedOnly = false;
            const flaggedBtn = document.getElementById('flaggedOnlyBtn');
            const allBtn = document.getElementById('allConversationsBtn');
            if (flaggedBtn) flaggedBtn.classList.remove('active');
            if (allBtn) allBtn.classList.add('active');
            break;
        case 'conversationType':
            currentFilters.conversationType = 'all';
            document.querySelectorAll('.type-option').forEach(option => {
                option.classList.toggle('active', option.dataset.type === 'all');
            });
            break;
        case 'dateRange':
            currentFilters.dateRange = 'this-week';
            currentFilters.customDate = null;
            document.querySelectorAll('.date-option').forEach(option => {
                option.classList.toggle('active', option.dataset.range === 'this-week');
            });
            const customDateInput = document.getElementById('customDate');
            if (customDateInput) customDateInput.value = '';
            break;
        case 'searchTerm':
            currentFilters.searchTerm = '';
            const searchInput = document.getElementById('conversationSearch');
            if (searchInput) searchInput.value = '';
            break;
    }

    currentPage = 1;
    renderTable();
    updateStats();
}

// Clear all filters
function clearAllFilters() {
    currentFilters = {
        flaggedOnly: false,
        conversationType: 'all',
        dateRange: 'this-week',
        customDate: null,
        searchTerm: ''
    };

    // Reset UI
    const flaggedBtn = document.getElementById('flaggedOnlyBtn');
    const allBtn = document.getElementById('allConversationsBtn');
    if (flaggedBtn) flaggedBtn.classList.remove('active');
    if (allBtn) allBtn.classList.add('active');

    document.querySelectorAll('.type-option').forEach(option => {
        option.classList.toggle('active', option.dataset.type === 'all');
    });

    document.querySelectorAll('.date-option').forEach(option => {
        option.classList.toggle('active', option.dataset.range === 'this-week');
    });

    const searchInput = document.getElementById('conversationSearch');
    if (searchInput) searchInput.value = '';
    
    const customDateInput = document.getElementById('customDate');
    if (customDateInput) customDateInput.value = '';

    currentPage = 1;
    renderTable();
    updateStats();
}

// ==================== EVENT LISTENERS SETUP ====================

function setupEventListeners() {
    // All Conversations button
    const allConversationsBtn = document.getElementById('allConversationsBtn');
    if (allConversationsBtn) {
        allConversationsBtn.addEventListener('click', function () {
            document.getElementById('allConversationsBtn').classList.add('active');
            document.getElementById('flaggedOnlyBtn').classList.remove('active');
            currentFilters.flaggedOnly = false;
            currentPage = 1;
            renderTable();
            updateStats();
        });
    }

    // Flagged Only button
    const flaggedOnlyBtn = document.getElementById('flaggedOnlyBtn');
    if (flaggedOnlyBtn) {
        flaggedOnlyBtn.addEventListener('click', function () {
            document.getElementById('flaggedOnlyBtn').classList.add('active');
            document.getElementById('allConversationsBtn').classList.remove('active');
            currentFilters.flaggedOnly = true;
            currentPage = 1;
            renderTable();
            updateStats();
        });
    }

    // Type filter dropdown
    const typeFilterBtn = document.getElementById('typeFilterBtn');
    if (typeFilterBtn) {
        typeFilterBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            document.getElementById('typeFilterDropdown').classList.toggle('show');
        });
    }

    // Type filter options
    document.querySelectorAll('.type-option').forEach(option => {
        option.addEventListener('click', function () {
            const type = this.dataset.type;
            currentFilters.conversationType = type;

            // Update UI
            document.querySelectorAll('.type-option').forEach(opt => {
                opt.classList.toggle('active', opt === this);
            });

            // Close dropdown
            document.getElementById('typeFilterDropdown').classList.remove('show');

            currentPage = 1;
            renderTable();
            updateStats();
        });
    });

    // Date filter dropdown
    const dateFilterBtn = document.getElementById('dateFilterBtn');
    if (dateFilterBtn) {
        dateFilterBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            document.getElementById('dateFilterDropdown').classList.toggle('show');
        });
    }

    // Date filter options
    document.querySelectorAll('.date-option').forEach(option => {
        option.addEventListener('click', function () {
            const range = this.dataset.range;
            currentFilters.dateRange = range;
            currentFilters.customDate = null;

            // Update UI
            document.querySelectorAll('.date-option').forEach(opt => {
                opt.classList.toggle('active', opt === this);
            });

            // Clear custom date input
            const customDateInput = document.getElementById('customDate');
            if (customDateInput) customDateInput.value = '';

            // Close dropdown
            document.getElementById('dateFilterDropdown').classList.remove('show');

            currentPage = 1;
            renderTable();
            updateStats();
        });
    });

    // Custom date apply
    const applyCustomDateBtn = document.getElementById('applyCustomDate');
    if (applyCustomDateBtn) {
        applyCustomDateBtn.addEventListener('click', function () {
            const customDateInput = document.getElementById('customDate');
            if (customDateInput) {
                const customDate = customDateInput.value;
                if (customDate) {
                    currentFilters.dateRange = 'custom';
                    currentFilters.customDate = customDate;

                    // Update UI
                    document.querySelectorAll('.date-option').forEach(opt => {
                        opt.classList.remove('active');
                    });

                    // Close dropdown
                    document.getElementById('dateFilterDropdown').classList.remove('show');

                    currentPage = 1;
                    renderTable();
                    updateStats();
                }
            }
        });
    }

    // Search functionality
    const conversationSearch = document.getElementById('conversationSearch');
    if (conversationSearch) {
        conversationSearch.addEventListener('input', function () {
            currentFilters.searchTerm = this.value.trim();
            currentPage = 1;
            renderTable();
            updateStats();
        });
    }

    // Main header search
    const mainSearch = document.getElementById('mainSearch');
    if (mainSearch) {
        mainSearch.addEventListener('input', function () {
            currentFilters.searchTerm = this.value.trim();
            currentPage = 1;
            renderTable();
            updateStats();
        });
    }

    // Clear filters button
    const clearFiltersBtn = document.getElementById('clearFiltersBtn');
    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', clearAllFilters);
    }

    // Page buttons
    document.querySelectorAll('.pagination-btn[data-page]').forEach(btn => {
        btn.addEventListener('click', function () {
            currentPage = parseInt(this.dataset.page);
            renderTable();
        });
    });

    // Prev page button
    const prevPageBtn = document.getElementById('prevPageBtn');
    if (prevPageBtn) {
        prevPageBtn.addEventListener('click', function () {
            if (!this.classList.contains('disabled')) {
                currentPage--;
                renderTable();
            }
        });
    }

    // Next page button
    const nextPageBtn = document.getElementById('nextPageBtn');
    if (nextPageBtn) {
        nextPageBtn.addEventListener('click', function () {
            if (!this.classList.contains('disabled')) {
                currentPage++;
                renderTable();
            }
        });
    }

    // Close dropdowns when clicking outside
    document.addEventListener('click', function () {
        const typeDropdown = document.getElementById('typeFilterDropdown');
        const dateDropdown = document.getElementById('dateFilterDropdown');
        
        if (typeDropdown) typeDropdown.classList.remove('show');
        if (dateDropdown) dateDropdown.classList.remove('show');
    });

    // Stop propagation for dropdowns
    document.querySelectorAll('.type-filter-dropdown, .date-filter-dropdown').forEach(dropdown => {
        dropdown.addEventListener('click', function (e) {
            e.stopPropagation();
        });
    });

    // Initialize Flatpickr for date picker if needed
    if (typeof flatpickr !== 'undefined') {
        flatpickr("#customDate", {
            dateFormat: "Y-m-d",
            maxDate: "today"
        });
    }
}

// ==================== EXPORT FUNCTIONS TO GLOBAL SCOPE ====================

window.removeFilter = removeFilter;
window.clearAllFilters = clearAllFilters;
window.archiveConversation = archiveConversation;
window.flagConversation = flagConversation;
window.viewConversationDetails = viewConversationDetails;
window.showActionsMenu = showActionsMenu;
window.viewConversation = viewConversation;

// ==================== MAIN INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', function () {
    console.log("DOM loaded, initializing conversations table...");
    
    // Initialize table with real data from Firestore
    initTable();
    
    // Setup event listeners
    setupEventListeners();
    
    console.log("Conversations table initialized");
});