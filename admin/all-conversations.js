// Sample conversation data with dates
        const conversationsData = [
            { id: 1, participants: "Jenny Wilson <> Theresa Webb", flagged: 2, type: "teacher-student", lastActivity: "5 mins ago", date: "2025-12-12" },
            { id: 2, participants: "Kristin Watson <> Brooklyn Simmons", flagged: 3, type: "teacher-family", lastActivity: "20 mins ago", date: "2025-12-12" },
            { id: 3, participants: "Jacob Jones <> Guy Hawkins", flagged: 4, type: "teacher-teacher", lastActivity: "32 mins ago", date: "2025-12-12" },
            { id: 4, participants: "Math SA", flagged: 5, type: "class-channel", lastActivity: "1 hour ago", date: "2025-12-12" },
            { id: 5, participants: "Ralph Edwards <> Marvin McKinney", flagged: 5, type: "teacher-student", lastActivity: "1 hour ago", date: "2025-12-12" },
            { id: 6, participants: "Chemistry 78", flagged: 5, type: "class-channel", lastActivity: "3 hours ago", date: "2025-12-12" },
            { id: 7, participants: "Brooklyn Simmons <> Jenny Wilson", flagged: 0, type: "teacher-teacher", lastActivity: "4 hours ago", date: "2025-12-12" },
            { id: 8, participants: "Math SB", flagged: 0, type: "class-channel", lastActivity: "4 hours ago", date: "2025-12-12" },
            { id: 9, participants: "Guy Hawkins <> Theresa Webb", flagged: 0, type: "teacher-student", lastActivity: "4 hours ago", date: "2025-12-12" },
            { id: 10, participants: "Family channel of Jacob Jones with Kevin Charles", flagged: 0, type: "family-channel", lastActivity: "1 day ago", date: "2025-12-11" },
            { id: 11, participants: "Marvin McKinney <> Theresa Webb", flagged: 0, type: "teacher-student", lastActivity: "2 days ago", date: "2025-12-10" },
            { id: 12, participants: "Math SB", flagged: 0, type: "class-channel", lastActivity: "2 days ago", date: "2025-12-10" },
            { id: 13, participants: "Marvin McKinney <> Kristin Watson", flagged: 0, type: "teacher-student", lastActivity: "2 days ago", date: "2025-12-10" },
            { id: 14, participants: "Guy Hawkins <> Theresa Webb", flagged: 0, type: "teacher-student", lastActivity: "2 days ago", date: "2025-12-10" },
            { id: 15, participants: "John Doe <> Jane Smith", flagged: 1, type: "teacher-family", lastActivity: "3 days ago", date: "2025-12-09" },
            { id: 16, participants: "Physics 101", flagged: 2, type: "class-channel", lastActivity: "4 days ago", date: "2025-12-08" },
            { id: 17, participants: "Alice Johnson <> Bob Brown", flagged: 0, type: "teacher-teacher", lastActivity: "5 days ago", date: "2025-12-07" },
            { id: 18, participants: "Family channel of Emily Davis", flagged: 3, type: "family-channel", lastActivity: "6 days ago", date: "2025-12-06" },
            { id: 19, participants: "History Club", flagged: 0, type: "class-channel", lastActivity: "1 week ago", date: "2025-12-05" },
            { id: 20, participants: "Tom Wilson <> Sarah Miller", flagged: 1, type: "teacher-student", lastActivity: "1 week ago", date: "2025-12-04" },
            { id: 21, participants: "Science Class 9A", flagged: 2, type: "class-channel", lastActivity: "8 days ago", date: "2025-12-04" },
            { id: 22, participants: "Robert Johnson <> Lisa Wang", flagged: 0, type: "teacher-family", lastActivity: "9 days ago", date: "2025-12-03" },
            { id: 23, participants: "English Literature Group", flagged: 0, type: "class-channel", lastActivity: "10 days ago", date: "2025-12-02" },
            { id: 24, participants: "Mike Taylor <> Emma Wilson", flagged: 4, type: "teacher-student", lastActivity: "11 days ago", date: "2025-12-01" },
            { id: 25, participants: "Parent-Teacher Meeting Group", flagged: 0, type: "family-channel", lastActivity: "12 days ago", date: "2025-11-30" },
            { id: 26, participants: "David Lee <> Sophia Chen", flagged: 1, type: "teacher-student", lastActivity: "15 days ago", date: "2025-11-27" },
            { id: 27, participants: "Music Club", flagged: 0, type: "class-channel", lastActivity: "18 days ago", date: "2025-11-24" },
            { id: 28, participants: "James Wilson <> Olivia Taylor", flagged: 2, type: "teacher-teacher", lastActivity: "20 days ago", date: "2025-11-22" },
            { id: 29, participants: "Family channel of Noah Smith", flagged: 0, type: "family-channel", lastActivity: "25 days ago", date: "2025-11-17" },
            { id: 30, participants: "Computer Science Group", flagged: 3, type: "class-channel", lastActivity: "30 days ago", date: "2025-11-12" },
            { id: 31, participants: "Alex Turner <> Mia Johnson", flagged: 0, type: "teacher-student", lastActivity: "35 days ago", date: "2025-11-07" },
            { id: 32, participants: "Math Olympiad Team", flagged: 0, type: "class-channel", lastActivity: "40 days ago", date: "2025-11-02" },
            { id: 33, participants: "Sarah Connor <> John Reese", flagged: 1, type: "teacher-family", lastActivity: "45 days ago", date: "2025-10-28" },
            { id: 34, participants: "Art Club Discussions", flagged: 0, type: "class-channel", lastActivity: "50 days ago", date: "2025-10-23" },
            { id: 35, participants: "Peter Parker <> Mary Jane", flagged: 0, type: "teacher-student", lastActivity: "60 days ago", date: "2025-10-13" }
        ];

        // State management
        let currentFilters = {
            flaggedOnly: false,
            conversationType: 'all',
            dateRange: 'this-week',
            customDate: null,
            searchTerm: ''
        };

        let currentPage = 1;
        const itemsPerPage = 14;

        // Initialize the table with all conversations
        function initTable() {
            renderTable();
            updateStats();
        }

        // Render table based on current filters and page
        function renderTable() {
            const filteredConversations = filterConversations();
            const paginatedConversations = paginateConversations(filteredConversations);
            const tableBody = document.getElementById('tableBody');

            // Clear table
            tableBody.innerHTML = '';

            // Render rows
            paginatedConversations.forEach(conversation => {
                const row = document.createElement('tr');

                // Map type to CSS class
                const typeClass = `type-${conversation.type.replace('-', '-')}`;
                const typeLabel = getTypeLabel(conversation.type);

                row.innerHTML = `
                    <td>
                        <div class="conversation-participants">${conversation.participants}</div>
                        <div class="conversation-date">${conversation.date}</div>
                    </td>
                    <td><span class="flagged-count">${conversation.flagged}</span></td>
                    <td><span class="conversation-type ${typeClass}">${typeLabel}</span></td>
                    <td class="time-ago">${conversation.lastActivity}</td>
                    <td class="actions-cell"><button class="actions-menu"><i class="fas fa-ellipsis-v"></i></button></td>
                `;

                tableBody.appendChild(row);
            });

            // Update pagination info
            updatePaginationInfo(filteredConversations.length);

            // Update filter status display
            updateFilterStatus();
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

        // Replace the isInDateRange function with this:
        function isInDateRange(dateStr) {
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

            document.getElementById('paginationInfo').textContent =
                `Showing ${start} to ${end} of ${total} conversations`;

            // Update page buttons
            updatePaginationButtons(total);
        }

        // Update pagination buttons
        // Replace the updatePaginationButtons function with this:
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
            document.getElementById('prevPageBtn').classList.toggle('disabled', currentPage === 1);
            document.getElementById('nextPageBtn').classList.toggle('disabled', currentPage === totalPages || totalPages === 0);

            // Show at least one page button
            if (totalPages === 0) {
                document.querySelector('.pagination-btn[data-page="1"]').style.display = 'flex';
            }
        }

        // Update stats based on filtered conversations
        function updateStats() {
            const filteredConversations = filterConversations();
            const totalFlagged = filteredConversations.reduce((sum, conv) => sum + conv.flagged, 0);

            document.getElementById('activeConversationsCount').textContent = filteredConversations.length;
            document.getElementById('flaggedCount').textContent = totalFlagged;
        }

        // Update filter status display
        function updateFilterStatus() {
            const filterStatus = document.getElementById('filterStatus');
            const filterTags = document.getElementById('filterTags');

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
                'family-channel': 'Family Channel'
            };
            return labels[type] || type;
        }

        // Remove a specific filter
        function removeFilter(filterKey) {
            switch (filterKey) {
                case 'flaggedOnly':
                    currentFilters.flaggedOnly = false;
                    document.getElementById('flaggedOnlyBtn').classList.remove('active');
                    document.getElementById('allConversationsBtn').classList.add('active');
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
                    document.getElementById('customDate').value = '';
                    break;
                case 'searchTerm':
                    currentFilters.searchTerm = '';
                    document.getElementById('conversationSearch').value = '';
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
            document.getElementById('flaggedOnlyBtn').classList.remove('active');
            document.getElementById('allConversationsBtn').classList.add('active');

            document.querySelectorAll('.type-option').forEach(option => {
                option.classList.toggle('active', option.dataset.type === 'all');
            });

            document.querySelectorAll('.date-option').forEach(option => {
                option.classList.toggle('active', option.dataset.range === 'this-week');
            });

            document.getElementById('conversationSearch').value = '';
            document.getElementById('customDate').value = '';

            currentPage = 1;
            renderTable();
            updateStats();
        }

        // DOM Content Loaded
        document.addEventListener('DOMContentLoaded', function () {
            // Initialize table
            initTable();

            // All Conversations button
            document.getElementById('allConversationsBtn').addEventListener('click', function () {
                document.getElementById('allConversationsBtn').classList.add('active');
                document.getElementById('flaggedOnlyBtn').classList.remove('active');
                currentFilters.flaggedOnly = false;
                currentPage = 1;
                renderTable();
                updateStats();
            });

            // Flagged Only button
            document.getElementById('flaggedOnlyBtn').addEventListener('click', function () {
                document.getElementById('flaggedOnlyBtn').classList.add('active');
                document.getElementById('allConversationsBtn').classList.remove('active');
                currentFilters.flaggedOnly = true;
                currentPage = 1;
                renderTable();
                updateStats();
            });

            // Type filter dropdown
            document.getElementById('typeFilterBtn').addEventListener('click', function (e) {
                e.stopPropagation();
                document.getElementById('typeFilterDropdown').classList.toggle('show');
            });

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
            document.getElementById('dateFilterBtn').addEventListener('click', function (e) {
                e.stopPropagation();
                document.getElementById('dateFilterDropdown').classList.toggle('show');
            });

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
                    document.getElementById('customDate').value = '';

                    // Close dropdown
                    document.getElementById('dateFilterDropdown').classList.remove('show');

                    currentPage = 1;
                    renderTable();
                    updateStats();
                });
            });

            // Custom date apply
            document.getElementById('applyCustomDate').addEventListener('click', function () {
                const customDate = document.getElementById('customDate').value;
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
            });

            // Search functionality
            document.getElementById('conversationSearch').addEventListener('input', function () {
                currentFilters.searchTerm = this.value.trim();
                currentPage = 1;
                renderTable();
                updateStats();
            });

            // Clear filters button
            document.getElementById('clearFiltersBtn').addEventListener('click', clearAllFilters);

            // Page buttons
            document.querySelectorAll('.pagination-btn[data-page]').forEach(btn => {
                btn.addEventListener('click', function () {
                    currentPage = parseInt(this.dataset.page);
                    renderTable();
                });
            });

            // Prev page button
            document.getElementById('prevPageBtn').addEventListener('click', function () {
                if (!this.classList.contains('disabled')) {
                    currentPage--;
                    renderTable();
                }
            });

            // Next page button
            document.getElementById('nextPageBtn').addEventListener('click', function () {
                if (!this.classList.contains('disabled')) {
                    currentPage++;
                    renderTable();
                }
            });

            // Close dropdowns when clicking outside
            document.addEventListener('click', function () {
                document.getElementById('typeFilterDropdown').classList.remove('show');
                document.getElementById('dateFilterDropdown').classList.remove('show');
            });

            // Stop propagation for dropdowns
            document.querySelectorAll('.type-filter-dropdown, .date-filter-dropdown').forEach(dropdown => {
                dropdown.addEventListener('click', function (e) {
                    e.stopPropagation();
                });
            });

            // Actions menu functionality
            document.addEventListener('click', function (e) {
                if (e.target.closest('.actions-menu')) {
                    e.preventDefault();
                    alert('Actions menu would open here with options to view, flag, or archive conversation.');
                }
            });

            // Update time ago dynamically (simulation)
            function updateTimeAgo() {
                const timeElements = document.querySelectorAll('.time-ago');
                const times = ['5 mins ago', '20 mins ago', '32 mins ago', '1 hour ago',
                    '3 hours ago', '4 hours ago', '1 day ago', '2 days ago'];

                timeElements.forEach(element => {
                    const randomTime = times[Math.floor(Math.random() * times.length)];
                    element.textContent = randomTime;
                });
            }

            // Simulate real-time updates every 30 seconds
            setInterval(updateTimeAgo, 30000);

            // Sidebar navigation active state
            document.querySelectorAll('.nav-item').forEach(item => {
                item.addEventListener('click', function () {
                    document.querySelectorAll('.nav-item').forEach(nav => {
                        nav.classList.remove('active');
                    });
                    this.classList.add('active');
                });
            });
        });